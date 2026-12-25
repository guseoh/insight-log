# InsightLog — 아키텍처 결정사항 및 프로젝트 진행 현황

- **저장소:** https://github.com/guseoh/insight-log
- **문서 버전:** v0.5.0 (상단 내비게이션 · 지식 스튜디오 · 좌우 분할 실시간 노트)
- **최종 업데이트:** 2026-12-25
- **프로젝트 성격:** 개인 로컬 교양 독서·문장 주석·재방문 아카이브 (로컬 웹 우선, 추후 배포 확장 가능 구조)

---

## 1. 제품 방향성 및 첫 버전(v0.2.1) 핵심 목표

InsightLog는 호기심을 따라 인문학·철학·심리학·사회학·정치·국제관계·경제·역사·과학을 넘나들며 교양을 쌓고, 같은 질문을 여러 관점(교양 칼럼·전문 자료·개인 블로그·책)으로 읽으며 생각을 넓히는 개인 서재다. (예술은 초기 관심 범위 제외)

강제 요약이나 퀴즈, 출석 체크 대신 **읽기 흐름을 끊지 않는 단일 핵심 루프**를 첫 버전에서 검증한다.

1. **호기심으로 시작:** 사전 분류나 과제 없이 홈의 예시 칼럼 또는 관심 URL로 즉시 읽기 화면에 진입한다.
2. **다른 관점으로 확장:** 예시 아티클에 연결된 개인 글·전문 자료·책 링크와 연결 이유(relatedResources)를 보고 관심 가는 자료로 확장한다.
3. **원하는 만큼만 기록:** 글만 읽고 마칠 수도 있고, 남기고 싶은 문장에 형광펜 표시와 선택적 짧은 주석(최대 1,000자)을 붙인다.
4. **내 표현으로 재방문:** 서재에서 제목·표시 문장·내 주석을 검색해 한 번의 클릭으로 원문의 정확한 구절 위치로 복원한다.

---

## 2. 주요 아키텍처 결정사항 (ADR 요약)

| 결정 영역 | 채택안 (v0.2.1) | 채택 이유 및 트레이드오프 |
| :--- | :--- | :--- |
| **MVP 범위 조정** | **원문 읽기 · 단일 문단 표시/주석 · 서재 검색/복원 · URL 가져오기 우선** | 요약 에디터, 직접 메모, 학습 캘린더, 다문단 일괄 표시, LLM 자동화는 일주일 실사용 후 도입 여부 판단으로 이연 (단, 기존 Step 1 DB 테이블은 보존) |
| **플랫폼 & 배포** | **로컬 웹 우선 (배포 보류) + CurrentUserProvider 추상화** | PC 긴 글 읽기와 문장 주석에 최적. 초기 인증·호스팅 제거(user_id=1 고정), 추후 멀티유저·배포 시 추상화 구현체만 교체 |
| **기술 스택** | **Spring Boot 3.x (Java 21, JPA, QueryDSL) + MySQL 8.0 + Next.js (App Router, TS, Tailwind)** | 백엔드 동시성(낙관적 락·멱등성)·인덱스·QueryDSL 커서/2-쿼리 검색 학습과 배포 확장성 동시 충족 |
| **DB 스키마 관리** | **Flyway 미사용 → Docker initdb.d (01_schema.sql, 02_seed.sql) + JPA ddl-auto: validate** | 1인 로컬 초기 개발 시 마이그레이션 체크섬 마찰 제거, MySQL DDL 직접 제어 및 validate 정합성 검증 |
| **관련 자료 저장** | **articles.related_resources_json 신설 및 홈·리더 API 응답 포함** | 핵심 목표인 다관점 자료(PERSONAL_BLOG, EXPERT_ARTICLE, BOOK + 연결 이유)를 별도 조인 없이 스냅샷으로 안정 제공 |
| **시드 진입 & GET 순수성** | **GET /articles/{id}는 순수 읽기 유지, 시드 서재 연결은 POST /library/entries (mode: seed) 또는 첫 기록 시 생성** | GET 요청의 부수효과(INSERT)와 다중 탭 동시 진입 시 유니크 충돌 방지 |
| **하이라이트 정합성 & 동시성** | **UTF-16 오프셋 + client_key 멱등성 + @Version(If-Match/ETag 412/428) + user_article_states 행 잠금** | 동일 문구 중복 출현 시에도 정확한 위치 복원, 재전송 중복·조용한 덮어쓰기 차단, 멀티유저 확장 시 타 독자 간 문단 락 경합 방지 |
| **서재 커서 정렬 & 검색** | **library_entries.last_activity_at 역정규화 + (user_id, last_activity_at DESC, id DESC) 인덱스 + 2-쿼리 검색** | 테이블 간 COALESCE 정렬의 Filesort 제거, EXISTS 1차 커서 페이징 + 2차 일치 하이라이트 배치 조회로 글당 1카드 페이징 보장 |
| **URL 정규화 & 한국어 추출** | **normalized_url + SHA-256 url_key_hash(UNIQUE) + 네이버 블로그 모바일/iframe 1회 추적(SSRF 재검사)** | InnoDB 인덱스 키 길이 제한(3072B) 회피, utm_* 제거·끝 슬래시 통일로 중복 방지, 네이버 블로그 iframe 본문 누락 대응 |
| **API 공통 계약** | **JSON 식별자 문자열 직렬화(ToStringSerializer), ISO 8601 타임존 시각, 통일 에러 포맷(code/message/details/retryable)** | JS Number 정밀도 손실 예방 및 프론트엔드의 code 기반 일관된 장애 복구 분기 |
| **대규모 트래픽·데이터 시스템 디자인** | **현재 스택(MySQL 8.0) 유지 + CQRS-lite(Query/Command 분리) + Port/Adapter 확장 경계** | 로컬 실행 단순성은 유지하면서 향후 Redis(캐시·분산 락·Write-Back), Read Replica, Outbox/비동기 큐, OpenSearch로 비즈니스 로직 변경 없이 교체 가능 ([SYSTEM_DESIGN.md](SYSTEM_DESIGN.md)) |
| **코드 품질 · 문서화 규율** | **OOP/SOLID 준수 + 모든 클래스 상단 역할/목적 주석(Javadoc/JSDoc) 필수 + 코드 내 학습 주석 제거** | 전체 단계 완료 후 코드 검토 가독성 극대화 및 학습 노트는 `docs/학습/` 단일 관리 |

---

## 3. MVP 범위 (v0.2.1)

### 3.1 포함 범위 (In-Scope)
- **홈 (/):** 첫 방문 시 예시 칼럼(featuredArticle) 제시, 서재 항목 생성 후 이어 읽기(resumeEntry) 및 최근 표시(recentHighlights) 노출
- **리더 & 주석 (/articles/[articleId]):** 600~700px 단열 본문, 관련 자료·책 링크 및 연결 이유, 단일 문단 UTF-16 오프셋 형광펜 즉시 저장, 선택적 주석(생성/수정/주석만 제거/전체 삭제 확인), 읽기 위치(last_block_id) 복원, 키보드 문단 구절 선택 접근성
- **서재 & 검색 (/library):** reader/link 구분 목록, 제목·표시 문장·주석 통합 검색(글당 1카드 + 원문 순서 matches 발췌), 클릭 시 원문 구절 점프 및 위치 유실 시 인용 폴백
- **URL 가져오기:** 공개 HTTP(S) URL 본문 추출(2MiB·10초 제한, 리디렉션마다 SSRF 재검사, 네이버 블로그 전처리), 추출 실패 시 재시도 또는 링크만 저장(LINK), 추후 본문 확보 시 동일 entryId로 READER 승격

### 3.2 후속 범위 (Post-MVP — 1주 실사용 후 판단)
- 아티클 마크다운 요약 에디터, 독립 직접 메모, 학습 캘린더, 커스텀 카테고리 분류 UI, 다문단 일괄 표시 및 다중 색상
- Markdown 내보내기, 원문 전체 전문 검색, 선택 문장 LLM 설명, AI 자동 생성·추천, 회원가입·로그인

---

## 4. 데이터베이스 스키마 현황 (MySQL 8.0 · 9개 테이블)

- **MVP 핵심 테이블 (6개):** users, articles(related_resources_json 포함), article_blocks, library_entries(신설), user_article_states(last_block_id 확장), highlights(client_key·version 확장)
- **후속 단계 보존 테이블 (3개):** categories, notes, learning_activity_logs
- **핵심 인덱스 및 제약:**
  - library_entries: UNIQUE(user_id, url_key_hash), UNIQUE(user_id, article_id), INDEX(user_id, last_activity_at DESC, id DESC), CHECK(READER/LINK 일관성)
  - highlights: UNIQUE(user_id, client_key), INDEX(user_id, article_id, block_id, start_offset, end_offset) 커버링 겹침 검사, INDEX(user_id, created_at DESC, id DESC) 홈 최근 표시 조회
  - article_blocks: UNIQUE(article_id, block_order)로 문단 순서 정렬 Filesort 제거
  - Hibernate 6 ddl-auto: validate 호환: DATETIME(6), VARCHAR + CHECK, VARCHAR(7) 유지

---

## 5. 모노레포 구조 및 운영 규칙

    insight-log/
    ├── .gitignore
    ├── AGENTS.md
    ├── docker-compose.yml
    ├── docs/
    │   ├── PRD.md
    │   ├── API_SPEC.md
    │   ├── SYSTEM_DESIGN.md
    │   ├── HARNESS.md
    │   ├── ERD.md
    │   ├── ERD.svg
    │   ├── DECISIONS_AND_PROGRESS.md
    │   └── 학습/
    │       ├── Highlight-JPA-Persistence.md
    │       └── JdbcTypeCode.md
    ├── docker/
    │   └── mysql/
    │       └── init/
    │           ├── 01_schema.sql
    │           └── 02_seed.sql
    ├── backend/          # Java 21, Spring Boot 3.5, JPA, QueryDSL, p6spy
    └── frontend/         # Next.js 16.5 App Router, TypeScript, Tailwind CSS 4

- **커밋 컨벤션:** type(scope): 한글 요약 (type: feat/fix/refactor/test/chore/docs/style, scope: infra/backend/frontend/root)
- **DB 초기화 명령어:** docker compose down -v && docker compose up -d
- **협업 원칙:** 에이전트가 [PRD](PRD.md), [API 명세서](API_SPEC.md), [하네스 규칙](HARNESS.md), [AGENTS.md](../AGENTS.md) 규칙에 따라 Step 2~5의 구현과 검증 게이트를 주도하며, 스키마(DDL)·외부 의존성·핵심 API 계약 변경이 필요할 때 사용자와 합의한다.

---

## 6. 단계별 진행 현황 (v0.2.1 구현 순서 기준)

| 단계 | 작업 범위 | 상태 | 핵심 학습 · 검증 포인트 |
| :--- | :--- | :--- | :--- |
| **Step 0. 기획 & 설계** | v0.2 원문 읽기·문장 주석 피벗 및 v0.2.1 보완 스펙 확정 | **완료** | 관련 자료, GET 순수성, 락 대상, 커서 인덱스, 네이버·SSRF 보완 |
| **Step 1. 기반 & DB 구축** | 모노레포 Git, Docker MySQL 8.0, Spring Boot/Next.js 스캐폴딩, v0.2.1 DDL(9테이블) 및 시드 적용 | **완료** | CHECK 제약, UTF-16 샘플 오프셋, EXPLAIN 커서 인덱스 검증 |
| **Step 2. 시드 리더 & 주석 저장** | 도메인 패키지, CurrentUserProvider, JPA 엔티티(validate), GET /home, GET /articles/{id}, PUT reading-position, POST/PATCH/DELETE highlights, 홈·리더·주석 UI | **완료** | 백엔드 17/17 테스트(단위·통합·멀티스레드 InnoDB 동시성·EXPLAIN), 프론트엔드 lint/tsc/build(Next.js 16.5 cacheComponents) 통과 |
| **Step 3. 서재 검색 & 재방문** | POST/GET /library/entries(seed, 커서 페이징, 2-쿼리 통합 검색), 서재 UI, 원문 구절 점프 및 위치 유실 폴백 | **완료** | 백엔드 24/24 테스트(커서 코덱·동시성 `[201,200]`·2-쿼리 글당 1카드/원문 순서·`EXPLAIN` 무 Filesort), 프론트엔드 lint/tsc/build(`/library`) 통과 |
| **Step 4. URL 가져오기 & 링크 카드** | URL 정규화·SHA-256 해시, 공개 주소/리디렉션 SSRF 방어, 2MiB/10초 제한 추출, 네이버 블로그 전처리, LINK→READER 승격 | **완료** | 백엔드 54/54 테스트(SSRF/리디렉션/2MiB/타임아웃/네이버 1회 iframe/비-트랜잭션 수집/동일 `entryId` 승격), 프론트엔드 lint/tsc/build 통과 |
| **Step 5. 마감 & 1주 실사용 검증** | 360px 반응형·키보드 문단 구절 선택 접근성, 장애 복구 UI(입력 유지·412 충돌 안내), 1주 사용 후 캘린더·요약·LLM 도입 판단 | **완료 (MVP v0.2.1 전체 완료)** | 클린 빌드 백엔드 **54/54** · 프론트엔드 lint/tsc/build **0 에러**, 브라우저 실기동 E2E-1/2/4/5/6/7(360px 무오버플로) 및 E2E-3(통합 테스트) 통과 |
| **Step 6. 카테고리·4색·완독·내보내기 (v0.3 트랙 A)** | DDL 변경 없이 `categories`, `learning_activity_logs` 활성화: 카테고리 CRUD/지정/서재 필터, 완독 토글(`ARTICLE_COMPLETED`), 4색 하이라이트(`YELLOW`/`GREEN`/`BLUE`/`PINK`) 및 주석 보존 PATCH, Markdown 내보내기 | **완료** | 백엔드 **57/57**(`Step6TrackAIntegrationTest` 포함, `ddl-auto: validate`) · 프론트엔드 lint/tsc/build **0 에러**, `LearningActivityRecorderPort` 확장 경계 도입 |
| **Step 7. 통합 노트 & 학습 캘린더 (v0.3 트랙 A)** | `notes`(`ARTICLE_SUMMARY`/`DIRECT_MEMO`) CRUD 및 `/notes` 화면, 월별 학습 활동 집계(`GET /api/v1/calendar?month=YYYY-MM`) 및 `/calendar` 화면 | **완료 (트랙 A v0.3.0 완료)** | 백엔드 **59/59**(`Step7NotesCalendarIntegrationTest` 포함, `ddl-auto: validate`) · 프론트엔드 lint/tsc/build **0 에러** |
| **Step 8. 데스크톱 에디토리얼 리디자인 (v0.4.0)** | 다크/라이트/시스템 테마(FOUC 방지), 안내 문구 제거, 인라인 플로팅 형광펜 툴바(텍스트 노드 없는 CSS 밑줄), 228px 앱 셸 + `Ctrl+K` 팔레트, 3단 리더 워크벤치(TOC/본문/주석·요약·자료), 12종 SVG 도식·매트릭스, 심화 아티클(1~4 강화 + 6~7 추가), `GET /api/v1/articles` 카탈로그, 마스터-디테일 노트(`/notes`), 캘린더 KPI 대시보드(`/calendar`) | **완료 (v0.4.0 완료)** | 백엔드 **59/59** · 프론트엔드 lint/tsc/build **0 에러** · 브라우저 실화면(다크모드/도식/플로팅 형광펜/노트/캘린더) 검증 완료, 트랙 B/C는 Issue [#8](https://github.com/guseoh/insight-log/issues/8)·[#9](https://github.com/guseoh/insight-log/issues/9)로 관리 |
| **Step 9. 상단 메뉴 · 스튜디오 홈 · 분할 노트 리더 (v0.5.0)** | 좌측 사이드바 → 56px 상단 내비게이션 바 전환, 블로그형 홈 → 구조화 테이블·Revisit 지식 데스크, 고딕 기본·단락 줄바꿈·`SECTION` 헤더 가독성 개선, 리더 우측 실시간 분할 `노트 정리` 스튜디오(`Ctrl+S`, `+ 표시 가져오기`, `노트 넓게/접기`) | **완료 (v0.5.0 완료)** | 프론트엔드 lint/tsc/build **0 에러** · 기존 하이라이트 오프셋 정합성 및 실화면 검증 완료 |

## Phase 2~4 추가 구현

- 홈 이어 읽기 우선 배치, 리더 집중 모드와 설정, 서재 필터 및 위치 복원, 문장 모음과 재방문, 노트 검색과 연결, 월간 회고를 추가했다.
- 즐겨찾기·독서 설정·노트 초안·수정 이력(통합 노트에서 수정 전 최대 10개)은 현재 브라우저에만 남는다. 노트 본문의 `#태그`와 `[[노트 제목]]`은 노트에 함께 저장되며 연결은 현재 목록의 제목으로 찾는다. 브라우저 내장 요약 모델이 사용 가능할 때만 직접 요청한 문장을 요약한다.
- 저장소 루트에서 Compose MySQL 실행 중 `python scripts/archive.py backup 경로.sql`로 전체 DB를 내보낸다. 사용자 정보도 포함되므로 저장소 외부에 안전하게 보관한다. 브라우저 전용 데이터는 제외된다.
- 직접 생성한 신뢰할 수 있는 파일만 `python scripts/archive.py restore 경로.sql`로 복원한다. SQL을 관리자 권한으로 실행한다. 새 insightlog_restore_시각 DB에 복원하며 애플리케이션 DB 연결이나 권한은 자동 변경하지 않는다.
