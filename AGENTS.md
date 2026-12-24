# InsightLog — Agent Guide

개인 로컬 교양 독서·문장 주석·재방문 아카이브(`Spring Boot 3.5 / Java 21 / JPA / QueryDSL / MySQL 8.0` + `Next.js 16.5 / React 19 / TypeScript / Tailwind CSS 4`).

## 협업 원칙 & 기준 문서 지도
에이전트가 구현·테스트·검증·문서 동기화를 주도한다. 코드를 수정하기 전 반드시 관련 문서를 확인한다.

- **제품 요구사항 & 수용 기준:** [docs/PRD.md](docs/PRD.md)
- **REST API 계약 & 에러 코드:** [docs/API_SPEC.md](docs/API_SPEC.md)
- **데이터 모델 & DB 제약:** [docs/ERD.md](docs/ERD.md) · [docker/mysql/init/01_schema.sql](docker/mysql/init/01_schema.sql)
- **시스템 디자인 & 확장 아키텍처:** [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md)
- **하네스 규칙 & 검증 게이트:** [docs/HARNESS.md](docs/HARNESS.md)
- **아키텍처 결정 & 진행 현황:** [docs/DECISIONS_AND_PROGRESS.md](docs/DECISIONS_AND_PROGRESS.md)
- **프론트엔드 프레임워크 규칙:** [frontend/AGENTS.md](frontend/AGENTS.md) (Next.js 16.5 규칙, 덮어쓰지 말 것)

## 핵심 불변식 Top 12 (상세: `docs/HARNESS.md` · `docs/SYSTEM_DESIGN.md`)
1. `01_schema.sql`이 DB 스키마 단일 진실 원천이다 (`ddl-auto: validate`, Flyway 도입 금지).
2. `open-in-view: false`를 유지하고 DTO 프로젝션/명시적 매핑을 사용한다.
3. 모든 Enum 컬럼은 `@Enumerated(EnumType.STRING)` + `@JdbcTypeCode(SqlTypes.VARCHAR)`로 매핑한다.
4. `ArticleBlock`은 발행 후 불변(`updated_at` 없음)이다.
5. `Highlight`는 `Persistable<Long>` + 초기 `version = 1L` 계약을 유지한다.
6. 하이라이트 생성은 `user_article_states` 행 비관적 락 + `client_key` 멱등성 + UTF-16 오프셋/서로게이트/원문 일치/겹침 검증 필수, 수정은 `If-Match`(`428`)/`@Version`(`412`) 필수다.
7. 모든 사용자 데이터 접근은 `CurrentUserProvider`를 경유한다 (`1L` 하드코딩 금지).
8. 응답의 모든 `Long` ID는 `@Json` (`ToStringSerializer`) 문자열로, 시각은 `KstTimeConverter`(`+09:00`)로, 에러는 `{ code, message, details, retryable }` 포맷으로 반환한다.
9. 모든 `GET` 엔드포인트는 순수 읽기 전용(DB 쓰기 금지)이며, 서재 검색은 `(user_id, last_activity_at DESC, id DESC)` 커서 기반 2-쿼리 패턴을 사용한다.
10. OOP/SOLID 및 확장 경계(CQRS-lite Query/Command 분리, Port/Adapter DI, 락 순서 `user_article_states` → `highlights` → `library_entries` 고정, DB 트랜잭션 내 외부 I/O 금지)를 준수한다.
11. 모든 클래스·인터페이스·레코드·Enum 상단에 역할·목적 주석(Javadoc/JSDoc)을 반드시 작성하고, 코드 내 장문 학습 주석은 제거한다.
12. 프론트엔드는 `cacheComponents: true` 환경(`frontend/next.config.ts`)과 TypeScript `strict: true`를 준수하고, `360px` 반응형·키보드 접근성·실패 시 입력 보존을 보장한다.

## 로컬 실행 및 검증 명령 (Windows PowerShell 5.1)

```powershell
# 1. MySQL 8.0 기동 (스키마 초기화가 필요할 때만 down -v)
docker compose up -d --wait

# 2. 백엔드 빌드 + 스키마 validate + 테스트
cd backend
.\gradlew.bat clean test

# 3. 프론트엔드 정적 검사 + 타입 체크 + 빌드
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

## 완료 기준 (Definition of Done)
- 구현 범위의 백엔드 테스트·프론트엔드 `lint` / `tsc --noEmit` / `build` 통과
- 해당 Step의 `docs/PRD.md` E2E 과제 확인 (쿼리 작업은 `EXPLAIN` 확인 포함)
- 변경된 DDL/API/요구사항/진척 상황을 대응 문서에 동기화
- 커밋 메시지 컨벤션: `type(scope): 한글 요약`
- 단계별 PR 워크플로: `feat/step<N>-<slug>` 브랜치 → 커밋·푸시 → `gh pr create` → `gh pr merge --merge --delete-branch` → `main` 최신화 후 다음 Step 진행
