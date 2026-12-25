# InsightLog — 시스템 디자인 (대규모 트래픽·데이터 확장 설계)

- **버전:** v0.3.0 (Step 2~6 설계 + Step 7 확장 경계)
- **최종 업데이트:** 2026-12-25
- **현재 런타임 스택:** Spring Boot 3.5 / Java 21 / JPA / QueryDSL / MySQL 8.0 / Next.js 16.5 (단일 로컬 구성 유지)
- **관련 문서:** [PRD](PRD.md) · [API 명세서](API_SPEC.md) · [ERD](ERD.md) · [하네스 규칙](HARNESS.md) · [아키텍처 결정](DECISIONS_AND_PROGRESS.md)

---

## 1. 설계 목표 및 규모 가정 (Capacity & Workload)

현재 로컬 실행 환경(`docker-compose.yml`, Spring Boot + MySQL 8.0)의 단순성을 그대로 유지하면서, **비즈니스 로직 수정 없이 어댑터 교체만으로** 대규모 트래픽·데이터 환경으로 확장 가능한 아키텍처를 설계한다.

### 1.1 현재 런타임 vs. 목표 확장 규모

| 구분 | 현재 MVP (로컬) | 목표 확장 규모 (설계 기준) |
| :--- | :--- | :--- |
| **사용자** | 단일 로컬 독자 (`user_id = 1`) | DAU 10만 ~ 100만 |
| **Read : Write 비율** | 읽기 중심 | 약 30 : 1 |
| **트래픽 피크** | 로컬 단건 요청 | 읽기 ~5,000 QPS / 쓰기 ~300 QPS |
| **데이터 규모** | 시드 5편 / 블록 20건 | `articles` 수백만 건 / `article_blocks`·`library_entries`·`user_article_states` 수천만 건 / `highlights` 1억 건+ |
| **인프라 구성** | Spring Boot 1대 + MySQL 8.0 1대 | Spring Boot 다중 인스턴스 + MySQL Primary/Read Replica + Redis + Outbox/Message Broker + 검색엔진 |

### 1.2 Step 2 핵심 병목 4가지
1. **인기 시드·오늘의 칼럼 읽기 핫스팟 (Thundering Herd):** 불변 본문을 매 요청 DB 조인으로 조회하면 핫스팟 시점에 커넥션 풀과 CPU가 먼저 고갈된다.
2. **동일 사용자 다중 탭·기기 하이라이트 동시 쓰기:** 경합, 데드락, 네트워크 재전송 중복 생성, 조용한 덮어쓰기(Lost Update)가 발생할 수 있다.
3. **스크롤 기반 `PUT reading-position` 쓰기 증폭 (Write Amplification):** 문단을 지날 때마다 DB UPDATE가 발생하면 읽기 비율이 높은 서비스에서 불필요한 I/O와 행 잠금을 유발한다.
4. **`open-in-view: false` 하의 비효율 쿼리·장기 트랜잭션:** N+1 조회, `Using filesort`, 트랜잭션 내 외부 I/O는 HikariCP 커넥션 풀을 빠르게 고갈시킨다.

---

## 2. 전체 아키텍처 및 확장 경계 (Port / Adapter)

### 2.1 현재 구조와 향후 확장 교체 지점

```mermaid
flowchart TD
    Client["Next.js 16.5 Client"] --> API["REST Controllers<br/>(HTTP 변환 · ETag/If-Match · Validation)"]

    subgraph App["Application Layer (CQRS-lite)"]
        QS["Query Services<br/>(@Transactional readOnly=true)<br/>HomeQueryService / ArticleReaderQueryService"]
        CS["Command Services<br/>(@Transactional)<br/>HighlightCommandService / ReadingPositionCommandService"]
    end

    API --> QS
    API --> CS

    subgraph Domain["Domain Layer (OOP · Pure Rules)"]
        Entities["Entities<br/>Article · ArticleBlock · LibraryEntry<br/>UserArticleState · Highlight"]
        Validators["Validators & Policies<br/>HighlightOffsetValidator · IfMatchVersionParser"]
    end

    QS --> Domain
    CS --> Domain

    subgraph Ports["Extension Ports (DIP Interfaces)"]
        PAuth["CurrentUserProvider"]
        PClock["Clock (Asia/Seoul)"]
        PCache["ArticleContentCachePort"]
        PLock["ArticleHighlightLockPort"]
        PAct["LibraryActivitySyncPort"]
        PBuf["ReadingPositionBufferPort"]
    end

    QS --> PAuth
    QS --> PCache
    CS --> PAuth
    CS --> PClock
    CS --> PLock
    CS --> PAct
    CS --> PBuf

    subgraph Now["MVP Adapters (현재 스택 유지)"]
        A1["LocalCurrentUserProvider (1L)"]
        A2["PassThroughArticleContentCacheAdapter"]
        A3["PessimisticUserArticleStateLockAdapter<br/>(MySQL FOR UPDATE)"]
        A4["SyncLibraryActivityAdapter<br/>(동일 트랜잭션 UPDATE)"]
        A5["DirectReadingPositionAdapter<br/>(조건부 DB UPDATE)"]
    end

    subgraph Future["Scale-Out Adapters (코드 무변경 교체)"]
        F1["JwtCurrentUserProvider"]
        F2["RedisArticleContentCacheAdapter<br/>(TTL + Jitter + SingleFlight)"]
        F3["RedissonHighlightLockAdapter<br/>(+ DB 제약 이중 방어)"]
        F4["OutboxAsyncLibraryActivityAdapter<br/>(Outbox + Kafka/Redis Streams)"]
        F5["RedisWriteBackPositionAdapter<br/>(Hash 버퍼 + 주기적 배치 Flush)"]
    end

    PAuth -.-> A1
    PCache -.-> A2
    PLock -.-> A3
    PAct -.-> A4
    PBuf -.-> A5

    PAuth -. "확장" .-> F1
    PCache -. "확장" .-> F2
    PLock -. "확장" .-> F3
    PAct -. "확장" .-> F4
    PBuf -. "확장" .-> F5

    A2 --> DB[("MySQL 8.0<br/>(향후 Primary / Read Replica)")]
    A3 --> DB
    A4 --> DB
    A5 --> DB
```

### 2.2 OOP / SOLID 계층 및 패키지 설계 (Step 2)

```text
com.insightlog
├── global
│   ├── auth/         # CurrentUserProvider (Port), LocalCurrentUserProvider (Adapter)
│   ├── common/       # BaseCreatedEntity, BaseTimeEntity, KstTimeConverter, ClockConfig
│   ├── config/       # JpaAuditingConfig, QueryDslConfig, WebConfig
│   ├── error/        # ErrorCode, BusinessException, ErrorResponse, GlobalExceptionHandler
│   ├── http/         # IfMatchVersionParser (ETag / If-Match 정규화·검증)
│   └── json/         # @Json (ToStringSerializer)
└── domain
    ├── home/
    │   ├── controller/   # HomeController
    │   ├── service/      # HomeQueryService (@Transactional readOnly = true)
    │   └── dto/          # Java record 응답 DTO
    ├── article/
    │   ├── entity/       # Article, ArticleBlock, UserArticleState, RelatedResource, Enums
    │   ├── repository/   # ArticleRepository, ArticleBlockRepository, UserArticleStateRepository
    │   ├── port/         # ArticleContentCachePort, ReadingPositionBufferPort
    │   ├── adapter/      # PassThroughArticleContentCacheAdapter, DirectReadingPositionAdapter
    │   ├── service/      # ArticleReaderQueryService, ReadingPositionCommandService
    │   ├── controller/   # ArticleReaderController, ReadingPositionController
    │   └── dto/
    ├── highlight/
    │   ├── entity/       # Highlight, HighlightColor
    │   ├── repository/   # HighlightRepository
    │   ├── policy/       # HighlightOffsetValidator (순수 도메인 검증기, DB 비의존)
    │   ├── port/         # ArticleHighlightLockPort
    │   ├── adapter/      # PessimisticUserArticleStateLockAdapter
    │   ├── service/      # HighlightCommandService
    │   ├── controller/   # HighlightController
    │   └── dto/
    └── library/
        ├── entity/       # LibraryEntry, EntryKind
        ├── repository/   # LibraryEntryRepository
        ├── port/         # LibraryActivitySyncPort
        └── adapter/      # SyncLibraryActivityAdapter
```

### 2.3 확장용 Port / Adapter 매핑표 (DIP)

| Port 인터페이스 | 역할 | 현재 Adapter (MVP) | 향후 확장 Adapter |
| :--- | :--- | :--- | :--- |
| `CurrentUserProvider` | 요청 사용자 식별 경계 | `LocalCurrentUserProvider` (`1L`) | JWT/OAuth 기반 SecurityContext 구현체 |
| `Clock` (`java.time.Clock`) | KST 현재 시각 주입 | `Clock.system(Asia/Seoul)` Bean | 테스트용 `Clock.fixed(...)` |
| `ArticleContentCachePort` | 불변 `Article` + `ArticleBlock` 조회 캐시 | `PassThroughArticleContentCacheAdapter` (DB 직조회) | `RedisArticleContentCacheAdapter` (TTL + Jitter + SingleFlight로 Cache Stampede 방지) |
| `ArticleHighlightLockPort` | `(userId, articleId)` 쓰기 직렬화 락 | `PessimisticUserArticleStateLockAdapter` (`SELECT ... FOR UPDATE`) | Redis 분산 락(Redisson) + DB 제약 이중 방어 |
| `LibraryActivitySyncPort` | `library_entries.last_activity_at` 갱신 및 시드 자동 연결 | `SyncLibraryActivityAdapter` (동일 트랜잭션 동기 갱신) | Transactional Outbox + Kafka / Redis Streams 비동기 컨슈머 |
| `ReadingPositionBufferPort` | 읽기 위치 고빈도 쓰기 흡수 | `DirectReadingPositionAdapter` (조건부 DB 갱신) | Redis Hash Write-Back 버퍼 + 주기적 배치 Flush |

> **설계 원칙:** 과도한 인프라 구축은 피하고, 인터페이스는 유스케이스별로 작게(ISP) 유지하며 실제 구현은 현재 스택(MySQL)에서 가장 단순하고 견고한 방식으로 작성한다.

---

## 3. Step 2 유스케이스별 대규모 트래픽·데이터 상세 설계

### 3.1 `GET /api/v1/home` — 공유 불변 데이터와 개인화 데이터 분리

- **쿼리 성격:** 순수 읽기 전용(`@Transactional(readOnly = true)`), DB Write 0.
- **구간별 설계:**
  1. `featuredArticle` (`status = 'PUBLISHED' AND source_type = 'CURATED'`, `publish_date DESC, id DESC`, `LIMIT 1`):
     - **공유 불변 데이터**이므로 모든 사용자가 같은 결과를 본다.
     - 인덱스 `idx_articles_status_publish_date (status, publish_date DESC)`로 상위 1건만 스캔한다.
     - 향후 Redis 전역 키(`home:featured:latest`, 짧은 TTL + 랜덤 Jitter)로 DB 히트를 사실상 0으로 축소할 수 있다.
  2. `resumeEntry` (`user_id = ? AND entry_kind = 'READER'`, `last_activity_at DESC, id DESC`, `LIMIT 1`):
     - 인덱스 `idx_library_entries_user_kind_activity (user_id, entry_kind, last_activity_at DESC, id DESC)`를 사용해 `Using filesort` 없이 1건만 읽는다.
     - 해당 글의 `highlightCount`는 `idx_highlights_user_article_block_offset` 커버링 COUNT로 조회하고, `lastBlockId`는 `user_article_states (uk_uas_user_article)`에서 단건 조회한다.
  3. `recentHighlights` (`user_id = ?`, `created_at DESC, id DESC`, `LIMIT 5`):
     - 인덱스 `idx_highlights_user_created (user_id, created_at DESC, id DESC)`로 상위 5건을 조회한다.
     - 각 하이라이트의 글 제목은 `articleId IN (...)` 1회 배치 조회로 매핑해 N+1을 원천 제거한다.
- **쿼리 예산:** 최대 4~5쿼리(N+1 = 0).

### 3.2 `GET /api/v1/articles/{articleId}` — 불변 본문 캐시 경계 & 메모리 정렬

- **쿼리 성격:** 순수 읽기 전용(`@Transactional(readOnly = true)`). DB Write가 없으므로 **향후 Read Replica 100% 라우팅**이 가능하고 다중 탭 동시 진입 시 유니크 충돌이 발생하지 않는다.
- **불변 원문 분리 (`ArticleContentCachePort`):**
  - `articles` 단건(PK 조회)과 `article_blocks` 목록(`uk_article_blocks_order`)은 **발행 후 불변**이므로 캐시 무효화(Invalidation) 복잡도가 사실상 0이다.
  - Cache-Aside 패턴 도입 시 키는 `article:content:{articleId}`로 단일화하고, 미존재·비노출 글에 대한 반복 조회(Cache Penetration)를 막기 위해 짧은 Negative TTL 캐싱을 적용할 수 있다.
- **하이라이트 정렬 최적화 (Filesort·조인 제거):**
  - `highlights`는 `idx_highlights_user_article_block_offset (user_id, article_id, block_id, start_offset, end_offset)`으로만 조회한다.
  - 응답 정렬(`blockOrder ASC, startOffset ASC`)은 DB에서 `article_blocks`와 JOIN + Filesort 하는 대신, **이미 로드된 `blocks` 리스트로 만든 `Map<Long, Integer> blockOrderById`를 이용해 메모리에서 정렬**한다. (단일 문서 내 하이라이트는 통상 수~수백 건 수준이므로 CPU 비용이 DB Filesort보다 훨씬 낮다.)
- **개인 상태 조회:** `library_entries (uk_library_entries_user_article)` 1건, `user_article_states (uk_uas_user_article)` 1건.
- **쿼리 예산:** 캐시 미스 시 최대 5쿼리 / 캐시 히트 시 개인 상태 3쿼리.

### 3.3 `PUT /api/v1/articles/{articleId}/reading-position` — 쓰기 증폭 억제

- **클라이언트 측 완화:**
  - `IntersectionObserver`로 현재 대표 문단을 감지하되 `1.0 ~ 2.0초` 디바운스 후 전송한다.
  - 마지막으로 저장 성공한 `blockId`와 동일하면 요청 자체를 생략한다.
- **서버 측 최적화 (`DirectReadingPositionAdapter`):**
  1. `blockId` 존재 및 `articleId` 소속 여부를 검증한다.
  2. `user_article_states`가 없으면 생성(동시 최초 생성 시 `uk_uas_user_article` 충돌을 잡아 재조회), 있으면 `last_block_id`와 `last_read_at`을 갱신한다.
  3. **불필요 UPDATE 억제:** 기존 `last_block_id`가 요청값과 동일하면 상태 UPDATE를 생략하거나(`last_read_at` 스로틀), 기존 `library_entries`가 존재하는 경우에만 `last_activity_at`을 갱신한다(서재 항목 신규 생성 금지).
- **향후 확장 (`ReadingPositionBufferPort`):**
  - 대규모 트래픽에서는 Redis Hash(`reading:pos:{userId}:{articleId}`)에 즉시 기록하고, Dirty Set을 주기적 스케줄러(예: 10~30초)가 배치 `INSERT ... ON DUPLICATE KEY UPDATE`로 MySQL에 Flush한다.

### 3.4 `POST` / `PATCH` / `DELETE` 하이라이트 & 주석 — 동시성 · 락 순서 · 정합성

#### (1) 전역 락/갱신 순서 고정 (Deadlock 방지)
모든 하이라이트/읽기 위치/서재 쓰기 트랜잭션은 **테이블 접근 순서를 항상 `user_article_states` → `highlights` → `library_entries`로 고정**한다. 서로 다른 두 트랜잭션이 교차 순서로 행 잠금을 잡지 않으므로 데드락 가능성을 구조적으로 제거한다.

#### (2) 락 격리도 (Hotspot 분리)
- 락 대상은 공유 자원(`articles`, `article_blocks`)이 아닌 **`user_article_states (user_id, article_id)`** 행이다.
- 인기 칼럼 하나에 10만 명이 동시에 형광펜을 저장해도 서로 다른 독자 간에는 락 경합이 발생하지 않는다.

#### (3) 최초 `user_article_states` 부재 시 레이스 컨디션 및 Gap Lock 회피
시드 글에 처음 하이라이트를 남기는 두 요청이 동시에 들어올 때, 미존재 행에 `SELECT ... FOR UPDATE`를 먼저 실행하면 MySQL InnoDB `REPEATABLE READ`에서 양쪽이 Gap Lock을 잡아 `INSERT` 시 **데드락(1213)**이 발생한다. 또한 락 획득 후 일반 `SELECT`가 이전 스냅샷을 읽으면 중복 `clientKey`를 놓친다.

이를 해결하기 위해 검증된 아래 두 가지 장치를 함께 적용한다 (`PessimisticUserArticleStateLockAdapter`, `HighlightCommandService.create`).
1. **앵커 행 선확보:** 비잠금 `findByUserIdAndArticleId`가 비어 있으면 `FOR UPDATE` 전에 **`INSERT IGNORE`**를 먼저 수행하고, 그다음 `SELECT ... FOR UPDATE`로 행 잠금을 획득한다.
2. **`Isolation.READ_COMMITTED` 적용:** `HighlightCommandService.create`에 `@Transactional(isolation = Isolation.READ_COMMITTED)`를 적용해, 락 대기를 마친 트랜잭션이 직전 커밋된 `highlights`(동일 `clientKey` 및 겹치는 범위)를 즉시 최신 상태로 읽도록 보장한다.

```mermaid
sequenceDiagram
    participant T1 as Request A (clientKey=K1)
    participant T2 as Request B (clientKey=K2)
    participant Lock as ArticleHighlightLockPort
    participant DB as MySQL (READ_COMMITTED)

    par 동시 최초 진입
        T1->>Lock: acquire(userId, articleId)
        T2->>Lock: acquire(userId, articleId)
    end
    Lock->>DB: 비잠금 SELECT (0건)
    Lock->>DB: INSERT IGNORE (uk_uas_user_article)
    Note over DB: T1만 행 삽입 성공 + X 락 보유,<br/>T2는 Gap Lock 없이 중복 검사 대기
    T1->>DB: SELECT ... FOR UPDATE (행 락 획득)
    T1->>DB: clientKey(K1) 확인 → 겹침 검사 → INSERT highlight → 서재 갱신
    T1->>DB: COMMIT (락 해제)
    T2-->>DB: INSERT IGNORE 무시 → SELECT ... FOR UPDATE 획득
    T2->>DB: READ_COMMITTED로 최신 커밋 조회<br/>(K1 일치 시 200 OK / 겹침 시 409)
    T2->>DB: COMMIT
```

> **구현 주의:** Hibernate 1차 캐시/세션 오염을 막기 위해 유니크 예외를 같은 트랜잭션에서 삼키는 패턴은 사용하지 않고 `INSERT IGNORE`를 사용한다.

#### (4) 멱등성 이중 방어
1. **애플리케이션 계층:** `user_article_states` 행 락 내부에서 `findByUserIdAndClientKey(userId, clientKey)` 조회 → 일치하면 `200 OK` + 기존 `ETag`, 대상 범위/텍스트 불일치 시 `409 HIGHLIGHT_CLIENT_KEY_CONFLICT`.
2. **DB 제약 계층:** `uk_highlights_user_client_key (user_id, client_key)`가 최종 중복 저장을 차단한다.

#### (5) 커버링 인덱스 기반 겹침 검사 (랜덤 I/O 0)
- `highlights`의 `idx_highlights_user_article_block_offset (user_id, article_id, block_id, start_offset, end_offset)`은 겹침 검사에 필요한 모든 컬럼을 포함한다.
- 쿼리:
  ```sql
  SELECT 1
  FROM highlights
  WHERE user_id = :userId
    AND article_id = :articleId
    AND block_id = :blockId
    AND start_offset < :newEnd
    AND end_offset > :newStart
  LIMIT 1
  ```
- 인덱스 리프 노드만으로 판정하므로 대규모 데이터에서도 테이블 랜덤 I/O가 발생하지 않는다.

#### (6) 낙관적 락 이중 방어 (`PATCH` / `DELETE`)
- `If-Match` 헤더 누락 시 `428 IF_MATCH_REQUIRED`.
- 엔티티 조회 후 사전 버전 비교 + JPA `@Version` 조건부 UPDATE (`WHERE id = ? AND version = ?`).
- 사전 비교를 통과한 찰나에 발생한 동시 수정은 Hibernate의 `ObjectOptimisticLockingFailureException`으로 감지해 `412 HIGHLIGHT_VERSION_CONFLICT` (`details.currentVersion`)로 변환한다.
- **참고:** `inlineMemo`가 변경 전과 동일해 dirty checking UPDATE가 생략되는 경우에도 현재 버전과 `200 OK`를 일관되게 반환한다.

#### (7) 수평 확장(파티셔닝·샤딩) 준비성
- 사용자 데이터 테이블(`library_entries`, `user_article_states`, `highlights`)의 모든 핵심 복합 인덱스가 `user_id`를 선두 컬럼으로 배치한다.
- 데이터가 억 단위를 넘어 단일 MySQL 한계에 근접할 경우 `user_id` 기준 Hash Partitioning 또는 Sharding으로 자연스럽게 확장할 수 있다.

---

## 4. Step 3 ~ 4 시스템 디자인 확장 프리뷰

### 4.1 Step 3 — 서재 커서 페이징 & 2-쿼리 통합 검색 상세 설계
- **Keyset Cursor 코덱 (`LibraryCursorCodec`):**
  - 패딩 없는 Base64URL JSON `{"lastActivityAt":"...+09:00","id":"12"}`로 `DATETIME(6)` 마이크로초 정밀도와 KST 오프셋을 보존한다.
  - `OFFSET` 대신 `(last_activity_at, id)` Keyset 조건으로 `idx_library_entries_user_activity` / `idx_library_entries_user_kind_activity` 인덱스를 타 깊은 페이지에서도 Filesort 없이 일정한 성능을 유지한다.
- **검색 확장 경계 (`LibrarySearchPort`):**
  - MVP: `QueryDslLibrarySearchAdapter` (2-쿼리 패턴 + LIKE 특수문자 `!`, `%`, `_` 이스케이프)
  - Phase 2 (중규모): 한국어 형태소/토큰 대응을 위한 MySQL `ngram` FULLTEXT 인덱스 도입(별도 스키마 검토)
  - Phase 3 (대규모): `highlights`/`library_entries` 변경 이벤트를 Transactional Outbox 또는 CDC(Debezium)로 OpenSearch/Elasticsearch에 비동기 색인
- **2-쿼리 + 배치 조립 실행 흐름 (N+1 = 0, ≤ 5쿼리):**
  1. **Query 1 (1차 커서 페이징):** `library_entries` 기준 `kind` 필터 + Keyset 커서 + 검색어 존재 시 `title LIKE OR EXISTS (SELECT 1 FROM highlights ...)`로 `size + 1`건을 조회해 글당 1카드를 보장한다.
  2. **Query 2 (2차 배치 매칭 조회):** 페이지 내 `articleId` 목록에 대해 `highlights` JOIN `article_blocks`를 1회 실행해 `block_order ASC, start_offset ASC` 순서로 `matches[]`를 조립한다.
  3. **메타데이터 배치 조립:** `articles`, `user_article_states`, `highlights GROUP BY article_id COUNT`를 각각 1회 배치 조회한다.
- **시드 서재 연결 (`POST /api/v1/library/entries`, `mode: SEED`):**
  - `ArticleHighlightLockPort` + `@Transactional(isolation = Isolation.READ_COMMITTED)`로 동시 중복 요청 시 데드락·500 없이 `[201, 200]` 멱등 응답을 보장한다.
  - 저장 시각은 MySQL `DATETIME(6)` 정밀도와 일치시키기 위해 `truncatedTo(ChronoUnit.MICROS)`로 정규화한다.

### 4.2 Step 4 — URL 가져오기 외부 I/O 격리 & 보안 설계 (구현 완료)
- **트랜잭션 경계 분리 (필수):**
  - `UrlImportOrchestrator`에는 **`@Transactional`을 절대 두지 않는다.**
  - `Fetch` → `Extract/Sanitize`를 무트랜잭션 구간에서 수행하고, 저장 시점에만 `LibraryEntryPersistenceService`의 단기 트랜잭션(`READ_COMMITTED`)을 열어 HikariCP 커넥션 풀 고갈을 원천 차단한다.
- **SSRF & 수집 안전장치 (`SsrfAddressValidator` · `SafeHttpUrlDocumentFetcher`):**
  - `UrlNormalizer`: `http`/`https` 외 스킴 및 userInfo 거부, 추적 파라미터(`utm_*`, `fbclid`, `gclid` 등) 제거, SHA-256 `url_key_hash` 중복 방지.
  - `SsrfAddressValidator`: `DnsResolverPort`로 해석된 **모든 IP**에 대해 루프백·사설·링크로컬/메타데이터(`169.254.169.254`)·CGNAT·멀티캐스트·IPv4-mapped IPv6 차단.
  - 리디렉션(최대 5홉) 매 홉 및 네이버 블로그 `mainFrame`/`PostView` iframe **1회 추적** 시 SSRF 재검사 + 남은 총 데드라인(10초) + 스트림 2MiB 상한 적용.
  - `HtmlArticleExtractor`: `script`/`style`/`iframe`/`nav`/`footer` 제거 및 `Safelist.none()` Sanitization으로 순수 텍스트 불변 블록 생성.
- **동시성·남용 방지 확장 경계:**
  - `UrlImportRateLimiterPort`: `InMemoryUrlImportRateLimiterAdapter`(분당 30회 슬라이딩 윈도우) → 추후 Redis Sliding Window 교체.
  - `UrlImportConcurrencyLimiter` (Bulkhead): 세마포어 기반 최대 8건 동시 수집으로 WAS 스레드 고갈 방지.
  - `LINK` → `READER` 승격: `findByIdAndUserIdForUpdate` 비관적 잠금으로 동일 `entryId` 유지 및 중복 승격(`409`) 방지.
  - 추후 동기 실행을 작업 큐/워커(`UrlImportQueuePort`, `202 Accepted` + 상태 조회)로 확장 가능.

### 4.3 Step 6 — 학습 활동 로그 확장 경계 (`LearningActivityRecorderPort`)
- **역할:** 하이라이트 생성(`HIGHLIGHT_CREATED`), 완독 전이(`ARTICLE_COMPLETED`) — 향후 Step 7 요약/메모 저장(`ARTICLE_SUMMARY_SAVED`, `DIRECT_MEMO_SAVED`) — 발생 시 `learning_activity_logs`에 KST `activity_date` 기준 이벤트를 기록한다.
- **불변식:** `learning_activity_logs`는 `updated_at`이 없는 append-only 로그 테이블이므로 `BaseCreatedEntity`를 상속한다.
- **MVP 어댑터:** `SyncLearningActivityRecorderAdapter` (동일 트랜잭션 내 동기 `INSERT`).
- **확장 어댑터:** Transactional Outbox + Kafka / Redis Streams 비동기 이벤트 파이프라인으로 비즈니스 로직 수정 없이 교체할 수 있다.
- **조회 최적화:** `idx_logs_user_date_category (user_id, activity_date, category_id)` 복합 인덱스를 활용해 Step 7 월간 캘린더 집계를 효율적으로 수행한다.

---

## 5. 성능 · 관측성 검증 기준

### 5.1 Step 2 엔드포인트별 쿼리 수 예산 (p6spy 확인)

| 엔드포인트 | 최대 쿼리 예산 | 필수 조건 |
| :--- | :--- | :--- |
| `GET /api/v1/home` | 5쿼리 이하 | DB Write 0, `recentHighlights` 제목 N+1 금지 |
| `GET /api/v1/articles/{id}` | 5쿼리 이하 (캐시 히트 시 3쿼리 이하) | DB Write 0, `highlights` 메모리 정렬 |
| `PUT /api/v1/articles/{id}/reading-position` | 4쿼리 이하 | 동일 위치 시 불필요 UPDATE 억제 |
| `POST /api/v1/articles/{id}/highlights` | 7쿼리 이하 | `user_article_states` 락 확보, 커버링 겹침 검사 |
| `PATCH /api/v1/highlights/{id}` | 4쿼리 이하 | `If-Match` + `@Version` 조건부 UPDATE |
| `DELETE /api/v1/highlights/{id}` | 4쿼리 이하 | 선택적 `If-Match` 검증, 서재 활동 시각 동기화 |

### 5.2 `EXPLAIN` 합격 기준
- 대상: `GET /home`의 `featuredArticle` / `resumeEntry` / `recentHighlights`, `POST /highlights`의 커버링 겹침 검사.
- 합격 기준: `type != ALL` (풀 테이블 스캔 금지), `Extra`에 `Using filesort` 없음, 겹침 검사는 `Extra`에 `Using index` 확인.
- 트랜잭션 원칙: 모든 Query 서비스는 `@Transactional(readOnly = true)`, 모든 DB 트랜잭션 내부에 외부 네트워크 I/O 금지.
