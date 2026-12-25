<div align="center">

# InsightLog

**깊이 있는 교양 독서 · 문장 주석 · 실시간 노트 · 재방문 아카이브**

`Next.js 16.5` · `React 19` · `TipTap v3` · `Tailwind CSS 4` · `Spring Boot 3.5` · `Java 21` · `JPA / QueryDSL` · `MySQL 8.0`

[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.5-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TipTap](https://img.shields.io/badge/TipTap-v3_Live_Markdown-D4A373?style=flat-square)](https://tiptap.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)

</div>

---

## 소개

**InsightLog**는 큐레이션 교양 아티클과 외부 웹 아티클을 한 곳에서 읽고, **UTF-16 오프셋 기반 4색 형광펜·주석**, **TipTap v3 실시간 라이브 마크다운 노트**, **동시 수정 충돌 방지(`ETag`/`If-Match`)**, **월간 학습 캘린더**, 그리고 **Codex/Dots 데일리 자동 발행 파이프라인**까지 하나로 연결한 로컬-퍼스트 독서·지식 아카이브 웹 애플리케이션입니다.

<p align="center">
  <img src="docs/images/01-home.png" alt="InsightLog 홈 스튜디오 화면" width="100%" />
</p>

---

## 시스템 아키텍처

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/architecture-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/images/architecture.png" />
    <img src="docs/images/architecture.png" alt="InsightLog System Architecture" width="100%" />
  </picture>
</p>

> 인터랙티브 원본 다이어그램: [`docs/architecture.html`](docs/architecture.html) (단일 HTML 파일, 오프라인 열람 가능)

### 핵심 설계 원칙

| 계층 | 설계 포인트 |
| :--- | :--- |
| **프론트엔드 (`Next.js 16.5`)** | `cacheComponents: true` + TypeScript `strict: true` · 뉴트럴 차콜 다크모드 기본 적용 · 데스크톱(`1440px`)·모바일(`360px`) 반응형 · TipTap v3 실시간 라이브 마크다운 |
| **백엔드 (`Spring Boot 3.5`)** | CQRS-lite Query/Command 분리 · `open-in-view: false` · `ETag`/`If-Match` + JPA `@Version` 낙관적 락(`428`/`412`) · `user_article_states` 비관적 행 잠금 + `client_key` 멱등성 |
| **외부 URL 수집 (`URL Importer`)** | 트랜잭션 외부 HTTP 수집 · SSRF 다중 방어(루프백·사설·링크로컬·메타데이터·IPv6 차단) · 최대 5홉 리디렉션 · 2MiB 스트림 제한 · 10초 타임아웃 · 실패 시 링크 카드 폴백 |
| **데이터베이스 (`MySQL 8.0`)** | [`01_schema.sql`](docker/mysql/init/01_schema.sql) 단일 진실 원천(`ddl-auto: validate`) · `utf8mb4` · Keyset 커서 2-쿼리 통합 검색 |
| **자동화 (`Codex · Dots`)** | `POST /api/v1/admin/articles` + [`scripts/publish_daily.py`](scripts/publish_daily.py)로 개인화 리서치 → 참고 링크 검증 → 초안(`DRAFT`)·발행(`PUBLISHED`) 파이프라인 |

---

## 주요 기능 및 화면

### 1. 고가독성 리더 & 실시간 TipTap 노트 스튜디오 (`/articles/[articleId]`)

- 뉴트럴 차콜 다크모드·글꼴(산세리프/세리프)·줄간격·본문 폭·종이 질감·집중 모드(`Esc` 종료)를 지원합니다.
- 우측 분할 패널에서 **TipTap v3 실시간 라이브 마크다운**(`# `, `## `, `- `, `> `, `**강조**`, `` `코드` ``)으로 즉시 서식이 반영된 노트를 작성하고 `Ctrl+S`로 저장합니다.
- 필요 시 `원문` 모드로 전환해 순수 Markdown 소스를 직접 편집할 수 있으며, 아티클 전체를 Markdown(`.md`)으로 내보낼 수 있습니다.

<p align="center">
  <img src="docs/images/02-reader-tiptap.png" alt="리더 화면과 TipTap 실시간 노트 스튜디오" width="100%" />
</p>

### 2. 의미 기반 4색 형광펜 · 인라인 팝오버 · 단축키

- 문단 내 텍스트를 드래그하면 플로팅 툴바가 열리며, **단축키 `1`~`4`**(색상별 즉시 저장)·**`M`**(주석 열기)·**`+ 노트`**(형광펜 저장과 동시에 우측 노트에 인용 삽입)를 지원합니다.
  - `1` 노랑(**핵심 개념**) · `2` 초록(**근거·사례**) · `3` 보라(**질문·반론**) · `4` 분홍(**인상적 문장**)
- 본문의 기존 하이라이트를 클릭하면 바로 위에 **인라인 빠른 편집 팝오버**가 나타나 색상 변경, 주석 미리보기/편집, 노트 인용 추가, 삭제를 한 번에 처리할 수 있습니다.
- 키보드 전용 하이라이트 모달과 UTF-16 서로게이트 경계·겹침 검증으로 오프셋 정합성을 보장합니다.

<p align="center">
  <img src="docs/images/03-highlight-popover.png" alt="하이라이트 인라인 팝오버와 의미 라벨" width="100%" />
</p>

### 3. 통합 노트 워크스페이스 & 동시 수정 충돌 보호 (`/notes`)

- 아티클 요약(`ARTICLE_SUMMARY`)과 독립 직접 메모(`DIRECT_MEMO`)를 마스터-디테일 화면에서 관리합니다.
- 기본 **라이브(TipTap)** 모드와 **분할 / 원문** 모드를 전환할 수 있으며, `#태그` · `[[노트 연결]]` · 로컬 수정 이력(최대 10개) 복원을 제공합니다.
- **Lost Update 방지:** 두 브라우저 창에서 같은 노트나 주석을 동시에 수정할 때 구버전 저장을 `412 Precondition Failed`로 차단하고, **사용자 초안을 유실 없이 유지한 채** 서버 최신 버전과 비교·적용·재저장할 수 있는 충돌 해결 패널을 제공합니다.

<p align="center">
  <img src="docs/images/04-notes-live.png" alt="통합 노트 라이브 마크다운 워크스페이스" width="100%" />
</p>

### 4. 개인 서재 · 외부 URL 본문 추출 · 통합 검색 (`/library`)

- 외부 블로그·기술 아티클 URL을 입력하면 본문과 메타데이터를 자동 추출해 리더 글로 저장하며, 이미지·추출 불가 페이지는 **링크 카드(`LINK`)**로 폴백 저장 후 추후 승격할 수 있습니다.
- UTM 등 트래킹 파라미터 정규화 기반 중복 방지와 SSRF 보안 검증을 적용했습니다.
- 커스텀 카테고리 필터, 즐겨찾기, Keyset 커서 기반 2-쿼리 통합 검색(제목·표시 문장·주석)을 지원합니다.

<p align="center">
  <img src="docs/images/05-library-url.png" alt="서재 목록과 외부 URL 가져오기" width="100%" />
</p>

### 5. 월간 학습 캘린더 (`/calendar`) & 문장 아카이브 (`/passages`)

- 월별 학습 활동 일수, 하이라이트·요약·완독·메모 건수를 캘린더 히트맵으로 집계하고, 일자별 상세 타임라인(KST `HH:mm` 표기)에서 원문/노트로 바로 이동합니다.
- `/passages`에서는 그동안 표시한 문장과 주석을 색상·검색어·주석 유무로 모아보고 다시 만날 수 있습니다.

<p align="center">
  <img src="docs/images/06-calendar.png" alt="월간 학습 캘린더" width="100%" />
</p>

---

## 빠른 시작 (Quick Start)

### 사전 요구사항

- **Java 21+**
- **Node.js 20+** & `npm`
- **Docker** (MySQL 8.0 컨테이너 기동용) 또는 로컬 MySQL 8.0

### 1. MySQL 8.0 데이터베이스 기동

```bash
docker compose up -d --wait
```

> [`docker/mysql/init/01_schema.sql`](docker/mysql/init/01_schema.sql)과 [`02_seed.sql`](docker/mysql/init/02_seed.sql)이 자동 초기화됩니다. 스키마를 처음부터 다시 초기화할 때만 `docker compose down -v && docker compose up -d --wait`를 실행하세요.

### 2. 백엔드 실행 (Spring Boot, `http://localhost:8080`)

```bash
cd backend
./gradlew bootRun          # macOS / Linux
.\gradlew.bat bootRun      # Windows PowerShell
```

### 3. 프론트엔드 실행 (Next.js, `http://localhost:3000`)

```bash
cd frontend
npm install
npm run dev                # 개발 서버
# 또는 프로덕션 빌드 실행
npm run build && npm run start
```

브라우저에서 **`http://localhost:3000`** 을 열면 바로 이용할 수 있습니다.

---

## Codex · Dots 데일리 큐레이션 자동화

InsightLog는 매일 개인화된 교양 글을 자동 생성·검증·등록할 수 있는 관리 API와 CLI를 제공합니다. 상세 가이드와 상시 프롬프트 예시는 [`docs/CODEX_DOTS_DAILY_PIPELINE.md`](docs/CODEX_DOTS_DAILY_PIPELINE.md)를 참고하세요.

```bash
# 1) 최근 하이라이트·노트·기존 제목을 JSON 컨텍스트로 추출 (Dots/Codex 리서치 입력)
python scripts/publish_daily.py --context

# 2) 작성된 데일리 글 JSON의 참고 URL 실존 여부를 검증한 뒤 초안(DRAFT) 등록
python scripts/publish_daily.py --file daily_article.json --status DRAFT --check-links

# 3) 초안 검토 후 발행(PUBLISHED) 전환
python scripts/publish_daily.py --publish-id 8
```

---

## 테스트 및 품질 검증 예시

### 1. 백엔드 단위 · 통합 테스트 (`Spring Boot + MySQL 8.0`)

```bash
cd backend
./gradlew clean test       # Windows: .\gradlew.bat clean test
```

주요 통합 테스트 스위트:
- [`Step2ApiIntegrationTest`](backend/src/test/java/com/insightlog/api/Step2ApiIntegrationTest.java) — 홈·리더 조회, UTF-16 오프셋·겹침·`clientKey` 멱등성, 하이라이트 `If-Match`/`@Version` 충돌(`428`/`412`)
- [`Step3LibraryIntegrationTest`](backend/src/test/java/com/insightlog/api/Step3LibraryIntegrationTest.java) — 서재 등록, 커서 페이징, 2-쿼리 통합 검색
- [`Step4UrlImportIntegrationTest`](backend/src/test/java/com/insightlog/api/Step4UrlImportIntegrationTest.java) — 외부 URL 추출, SSRF 차단(`422`), 2MiB 제한(`413`), 타임아웃(`504`), 링크→리더 승격
- [`Step7NotesCalendarIntegrationTest`](backend/src/test/java/com/insightlog/api/Step7NotesCalendarIntegrationTest.java) — 통합 노트 CRUD, `If-Match` 낙관적 락(`428`/`412`), 동시 2스레드 경합 테스트(`200` 1건 + `412` 1건), 월간 캘린더 집계
- [`CuratedArticleAdminIntegrationTest`](backend/src/test/java/com/insightlog/api/CuratedArticleAdminIntegrationTest.java) — 데일리 큐레이션 초안 생성, 발행일 중복 차단(`409`), 더미 URL 거부(`400`), 발행 전환

### 2. 프론트엔드 정적 검사 · 타입 체크 · 프로덕션 빌드

```bash
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

### 3. REST API 동작 확인 (`curl` 예시)

```bash
# 헬스 체크
curl -s http://localhost:8080/api/v1/health

# 노트 생성 (ETag: "1" 반환)
curl -i -X POST http://localhost:8080/api/v1/notes \
  -H "Content-Type: application/json" \
  -d '{"title":"독서 메모","contentMd":"## 핵심\n- 질문 먼저 적기"}'

# 노트 수정 (If-Match 필수, 구버전 전달 시 412 NOTE_VERSION_CONFLICT)
curl -i -X PATCH http://localhost:8080/api/v1/notes/1 \
  -H "Content-Type: application/json" \
  -H 'If-Match: "1"' \
  -d '{"contentMd":"## 핵심\n- 버전 검증 통과 후 수정"}'

# 외부 URL SSRF 차단 확인 (422 URL_NOT_ALLOWED_SSRF)
curl -i -X POST http://localhost:8080/api/v1/library/entries \
  -H "Content-Type: application/json" \
  -d '{"mode":"URL","url":"http://127.0.0.1:8080/api/v1/health"}'
```

---

## 프로젝트 구조 & 문서

```text
insight-log/
├── backend/                 # Spring Boot 3.5 · Java 21 · JPA · QueryDSL
│   └── src/main/java/com/insightlog/
│       ├── domain/          # article, highlight, library, note, calendar, category, urlimport, archive
│       └── global/          # error(표준 에러 코드), http(If-Match 파서), auth, common
├── frontend/                # Next.js 16.5 · React 19 · TipTap v3 · Tailwind CSS 4
│   └── src/
│       ├── app/             # /, /articles/[articleId], /library, /notes, /passages, /calendar
│       └── components/      # reader, markdown(LiveMarkdownEditor), notes, library, calendar, theme
├── docker/mysql/init/       # 01_schema.sql (단일 스키마 원천), 02_seed.sql
├── scripts/                 # publish_daily.py (Codex/Dots 데일리 발행 CLI), archive.py
└── docs/                    # 설계·명세 문서 및 스크린샷·아키텍처 다이어그램
```

| 문서 | 설명 |
| :--- | :--- |
| [`docs/PRD.md`](docs/PRD.md) | 제품 요구사항 및 수용 기준 |
| [`docs/API_SPEC.md`](docs/API_SPEC.md) | REST API 명세, `ETag`/`If-Match` 규약, 표준 에러 코드표 |
| [`docs/ERD.md`](docs/ERD.md) | 데이터 모델 및 테이블 제약 |
| [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md) | CQRS-lite · 락 순서 · 확장 아키텍처 |
| [`docs/CODEX_DOTS_DAILY_PIPELINE.md`](docs/CODEX_DOTS_DAILY_PIPELINE.md) | Codex/Dots 데일리 글 자동 발행 파이프라인 가이드 |
| [`docs/architecture.html`](docs/architecture.html) | `stack-diagram` 기반 인터랙티브 시스템 아키텍처 다이어그램 |
