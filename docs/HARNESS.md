# InsightLog — 에이전트 하네스 규칙 및 검증 플레이북

- **버전:** v0.2.1
- **최종 업데이트:** 2026-12-25
- **적용 대상:** InsightLog 모노레포에서 작업하는 모든 구현 에이전트
- **관련 문서:** [AGENTS.md](../AGENTS.md) · [PRD](PRD.md) · [API 명세서](API_SPEC.md) · [ERD](ERD.md) · [시스템 디자인](SYSTEM_DESIGN.md)

---

## 1. 협업 모델 및 작업 사이클

### 1.1 에이전트 주도 구현 원칙
기존의 "사용자 직접 구현" 원칙을 전환하여, **에이전트가 Step 2~5의 코드 작성·테스트·검증·문서 동기화를 주도한다.**

매 작업 단위는 아래 6단계 사이클을 따른다.
1. **브랜치 분기:** 최신 `main`에서 `feat/step<N>-<slug>` 브랜치를 생성한다.
2. **스펙 확인:** `PRD.md`, `API_SPEC.md`, `ERD.md`, `SYSTEM_DESIGN.md`, `01_schema.sql`에서 대상 요구사항과 불변식을 확인한다.
3. **수직 슬라이스 구현:** 작은 단위로 백엔드(Entity/Repository/Service/Controller/예외) → 테스트 → 프론트엔드(API 타입/컴포넌트/페이지) 순으로 구현한다.
4. **검증 게이트 통과:** 아래 3절의 Gate 1~4 중 해당 범위를 모두 실행하고 통과를 확인한다.
5. **문서 동기화 및 커밋:** 구현 결과에 맞게 문서를 갱신하고 논리 단위 커밋을 남긴다.
6. **PR 생성 및 병합:** 원격 브랜치 푸시 → `gh pr create` → `gh pr merge --merge --delete-branch` → `main` 최신화 후 다음 Step을 진행한다.
- **커밋 컨벤션:** `type(scope): 한글 요약`
  - `type`: `feat`, `fix`, `refactor`, `test`, `chore`, `docs`, `style`
  - `scope`: `infra`, `backend`, `frontend`, `root`

### 1.2 문서 동기화 의무 매트릭스

| 변경 대상 | 반드시 함께 업데이트할 문서 |
| :--- | :--- |
| DB DDL (`docker/mysql/init/01_schema.sql`) | `docs/ERD.md` (+ 구조 변경 시 `docs/ERD.svg`) |
| REST API 경로/요청/응답/에러 코드 | `docs/API_SPEC.md` |
| 기능 요구사항/수용 기준/범위 | `docs/PRD.md` |
| 단계별 완료 현황/아키텍처 결정 | `docs/DECISIONS_AND_PROGRESS.md` |
| 시스템 아키텍처/Port·Adapter/락·캐시 전략 | `docs/SYSTEM_DESIGN.md` |

---

## 2. 절대 준수 불변식 (Hard Guardrails)

### 2.1 DB & JPA
1. **단일 진실 원천:** `docker/mysql/init/01_schema.sql`이 스키마의 진실 원천이다. `spring.jpa.hibernate.ddl-auto: validate`를 유지하며, Flyway 등 마이그레이션 도구를 임의로 도입하지 않는다.
2. **OSIV 비활성화 유지:** `spring.jpa.open-in-view: false`를 유지한다. 컨트롤러나 직렬화 계층에서 Lazy 로딩이 발생하지 않도록 DTO 프로젝션이나 명시적 서비스 계층 매핑을 사용한다.
3. **Enum 매핑 규칙:** MySQL `VARCHAR` 컬럼과 Hibernate 6.2+ 정합성을 위해 모든 Enum 필드에 `@Enumerated(EnumType.STRING)` + `@JdbcTypeCode(SqlTypes.VARCHAR)`를 함께 명시한다. ([학습 문서](학습/JdbcTypeCode.md))
4. **불변 본문 블록:** `ArticleBlock`은 `BaseCreatedEntity`를 상속한다(`updated_at` 없음). 발행·저장된 본문 블록을 수정하는 API를 추가하지 않는다.
5. **Highlight 영속성 & 동시성:**
   - `Persistable<Long>` 구현과 초기 `version = 1L` (`isNew() -> this.id == null`) 계약을 유지한다. ([학습 문서](학습/Highlight-JPA-Persistence.md))
   - 생성 시 `user_article_states` 행 비관적 락(`FOR UPDATE`) + `(user_id, client_key)` 멱등성 + `block_id` 소속 일치 + UTF-16 오프셋 범위/서로게이트 경계 + `selected_text` 일치 + 문단 내 겹침 검사 + `inline_memo` 1,000자 제한을 모두 검증한다.
   - 수정 시 `If-Match` 헤더 필수(`428`) + `@Version` 낙관적 락(`412`)을 적용한다.
6. **사용자 경계 추상화:** 모든 사용자 스코프 조회·쓰기는 `CurrentUserProvider`를 경유한다. 서비스·리포지토리·컨트롤러에 `1L`을 하드코딩하지 않는다.

### 2.2 API & 직렬화
7. **ID 문자열 직렬화:** 모든 응답 DTO의 `Long` ID에는 `@Json` (`ToStringSerializer`)을 붙여 문자열로 직렬화한다.
8. **KST 오프셋 시각:** 모든 응답 시각은 `KstTimeConverter.toOffsetDateTime(...)`으로 `+09:00` `OffsetDateTime`을 반환한다.
9. **통일 에러 포맷:** `@RestControllerAdvice`에서 모든 예외를 `{ code, message, details, retryable }` 형식으로 변환하며, 스택 트레이스를 클라이언트에 노출하지 않는다.
10. **GET 순수성:** 모든 `GET` 엔드포인트에서 `INSERT`/`UPDATE`/`DELETE`를 수행하지 않는다.

### 2.3 쿼리 · 동시성 · 성능
11. **커서 인덱스 유지:** 서재 목록·검색은 `(user_id, last_activity_at DESC, id DESC)` 인덱스를 타는 커서 페이징을 사용한다. 테이블 간 `COALESCE` 정렬이나 Filesort를 유발하는 쿼리를 작성하지 않는다.
12. **2-쿼리 통합 검색:** 검색어가 있을 때는 Query 1(`EXISTS` 조건 커서 페이징으로 글당 1카드) + Query 2(페이지 내 `articleId` 대상 일치 하이라이트 배치 조회) 구조를 지켜 N+1과 카드 중복을 방지한다.
13. **전역 락 순서 & 트랜잭션 격리:** 모든 쓰기 트랜잭션의 테이블 접근 순서는 `user_article_states` → `highlights` → `library_entries`로 고정해 데드락을 방지한다. 외부 HTTP I/O는 절대 `@Transactional` 내부에서 실행하지 않으며, 모든 Query 서비스는 `@Transactional(readOnly = true)`를 사용한다. ([시스템 디자인](SYSTEM_DESIGN.md))
14. **쿼리 수 예산 준수:** [시스템 디자인 5.1절](SYSTEM_DESIGN.md#51-step-2-엔드포인트별-쿼리-수-예산-p6spy-확인)의 엔드포인트별 쿼리 상한을 지키고 p6spy와 `EXPLAIN`으로 N+1·Filesort 부재를 검증한다.

### 2.4 보안 (Step 4 URL 가져오기)
15. **SSRF & 수집 안전장치:**
    - `http`, `https` 외 스킴 금지.
    - DNS 해석 결과에서 루프백·사설·링크로컬·메타데이터(`169.254.169.254`)·멀티캐스트·미지정 IP 차단.
    - 리디렉션(최대 5회) 매 홉 및 네이버 블로그 모바일/iframe 1회 추적 대상 URL에 대해 SSRF 검사 재수행.
    - 스트림 기준 최대 2MiB 읽기 상한, 총 타임아웃 10초, HTML Sanitization 필수.

### 2.5 프론트엔드 (Next.js 16.5 / React 19 / Tailwind CSS 4)
16. **`frontend/AGENTS.md` 준수:** Next.js 16.5의 API/규약 변경사항은 작업 전 `frontend/node_modules/next/dist/docs/` 문서를 확인한다.
17. **`cacheComponents: true` 대응:** `frontend/next.config.ts`에 `cacheComponents: true`가 켜져 있으므로 요청 시점 데이터(`params`, `searchParams`, `no-store` fetch)를 읽는 Server Component는 `<Suspense>` 경계 등 Next.js 16 규칙을 지켜 `npm run build`를 통과시킨다.
18. **타입 안전성:** TypeScript `strict: true`를 유지하고 `any`를 금지한다. API 응답/요청 타입은 `docs/API_SPEC.md`와 1:1로 맞춘다.
19. **반응형·접근성·장애 복구:** `360px` 뷰포트 깨짐 금지, 키보드만으로 문단 구절 선택·저장 가능, 네트워크 실패/`412` 충돌 시 사용자 입력을 잃지 않고 복구 UI를 제공한다.

### 2.6 OOP · SOLID · 코드 품질 & 클래스 주석 규칙
20. **OOP & SOLID 원칙 준수:**
    - **SRP:** Controller(HTTP 변환/헤더), QueryService(읽기 전용), CommandService(쓰기/트랜잭션), Entity(도메인 상태 전이), Validator/Policy(순수 도메인 규칙), Port/Adapter(인프라 연동)로 책임을 엄격히 분리한다.
    - **OCP / DIP:** 인증(`CurrentUserProvider`), 시각(`Clock`), 캐시(`ArticleContentCachePort`), 락(`ArticleHighlightLockPort`), 활동 동기화(`LibraryActivitySyncPort`), 읽기 위치 버퍼(`ReadingPositionBufferPort`) 등 확장 경계는 Port 인터페이스에 의존하고 Adapter를 DI로 주입한다.
    - **ISP / LSP:** 거대한 만능 서비스·인터페이스를 피하고 유스케이스·역할 단위로 작게 분리한다.
    - **캡슐화·불변성:** DTO는 Java `record`로 작성하고, 엔티티에 무분별한 `@Setter`를 두지 않으며 의도를 드러내는 도메인 메서드로 상태를 변경한다.
21. **클래스 역할·목적 주석 필수 & 학습 주석 제거:**
    - 모든 Java 클래스·인터페이스·레코드·Enum 및 프론트엔드 핵심 모듈 상단에 **역할과 목적을 설명하는 주석(Javadoc / JSDoc)**을 반드시 작성한다.
    - 소스 파일 내 장문 학습 주석(`/* ... */`)은 작성하지 않고, 기존에 남아 있는 학습 주석은 모두 제거한다. (학습 노트는 `docs/학습/` 문서로만 관리한다.)

---

## 3. 필수 검증 게이트 (Windows PowerShell 5.1 기준)

각 Step 완료 선언 전 해당 게이트를 순서대로 실행한다.

| Gate | 검증 대상 | 실행 명령 / 확인 내용 | 통과 기준 |
| :--- | :--- | :--- | :--- |
| **Gate 1** | DB & Backend | `docker compose up -d --wait`<br>`backend/`에서 `.\gradlew.bat clean test` | `ddl-auto: validate`, QueryDSL Q클래스 생성, 전체 단위/통합 테스트 통과 |
| **Gate 2** | Query & Concurrency | MySQL `EXPLAIN` 실행(서재 목록·검색)<br>하이라이트 동시성/멱등성/`412`/`428`/겹침 테스트 | Filesort 없이 의도한 인덱스 사용, 동시성/멱등성 테스트 통과 |
| **Gate 3** | Frontend | `frontend/`에서 `npm run lint`; `npx tsc --noEmit`; `npm run build` | ESLint·TypeScript·Next.js 프로덕션 빌드 모두 0 에러 |
| **Gate 4** | E2E Acceptance | [PRD 5.2절](PRD.md#52-7개-출시-검증-과제-e2e-release-acceptance-gate)의 해당 Step 과제 실행 | 대상 E2E 시나리오 모두 통과 |

> **PowerShell 주의:** Windows PowerShell 5.1에서는 `&&` 대신 `;`와 `$LASTEXITCODE` 확인을 사용한다.

---

## 4. Step 2 착수 전 선행 정리 체크리스트

문서화 시점(2026-12-25) 코드 교차 점검에서 확인된 항목이며, Step 2 구현 첫 작업으로 처리한다.

- [x] `CurrentUseProvider` → `CurrentUserProvider` 인터페이스명 오타 수정 (`global/auth/CurrentUserProvider.java`, `global/auth/LocalCurrentUserProvider.java`)
- [x] [`WebConfig.java`](../backend/src/main/java/com/insightlog/global/config/WebConfig.java) CORS 확장 (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, 허용 헤더 `Content-Type`, `If-Match`, `Accept`, 노출 헤더 `ETag`)
- [x] [`Article.java`](../backend/src/main/java/com/insightlog/domain/article/entity/Article.java) `status` 필드에 `@Column(name = "status", length = 20, nullable = false)` 명시 및 `subtitle` 필드명 통일
- [x] 기존 엔티티·공통 파일 하단 학습 주석(`/* ... */`) 전부 삭제 및 모든 클래스·인터페이스·레코드·Enum 상단에 역할·목적 Javadoc 작성

---

## 5. 중단 및 사용자 확인 (Escalation) 기준

에이전트는 아래 상황이 발생하면 임의로 결정하지 않고 작업을 멈춘 뒤 사용자에게 확인을 요청한다.

1. `docker/mysql/init/01_schema.sql`의 DDL 변경이 필요한 경우
2. 새로운 외부 의존성(예: Jsoup, HTML Sanitizer, 프론트엔드 UI/테스트 라이브러리) 추가가 필요한 경우
3. `docs/API_SPEC.md`의 공개 계약을 깨는 변경이 필요한 경우
4. Docker/MySQL 로컬 환경 문제 등으로 Gate 1 검증을 실행할 수 없는 경우
5. `PRD.md`에 정의되지 않은 제품 동작(예: `SCHEDULED` 아티클 노출 정책 변경 등)을 새로 결정해야 하는 경우
