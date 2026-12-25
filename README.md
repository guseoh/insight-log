<div align="center">

# InsightLog

**교양 독서 · 문장 주석 · 실시간 라이브 마크다운 · 재방문 아카이브**

[![Java 21](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square&logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot 3.5](https://img.shields.io/badge/Spring_Boot-3.5-6DB33F?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Next.js 16.5](https://img.shields.io/badge/Next.js-16.5-111111?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TipTap v3](https://img.shields.io/badge/TipTap-v3_Live_Markdown-D4A373?style=flat-square)](https://tiptap.dev/)
[![MySQL 8.0](https://img.shields.io/badge/MySQL-8.0-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)

<br />

[주요 기능](#-주요-기능) · [아키텍처](#-시스템-아키텍처) · [빠른 시작](#-빠른-시작) · [데일리 자동화](#-codex--dots-데일리-자동화) · [테스트](#-테스트-및-검증)

</div>

<br />

<p align="center">
  <img src="docs/images/01-home.png" alt="InsightLog 홈 스튜디오" width="100%" />
</p>

---

## 한눈에 보기

**InsightLog**는 큐레이션 교양 글과 외부 웹 아티클을 한곳에서 읽고, 문장 단위로 기록·정리·재방문하는 **로컬-퍼스트 독서 아카이브**입니다.

- **읽기와 정리를 한 화면에서** — 뉴트럴 차콜 다크모드 리더와 **TipTap v3 실시간 라이브 마크다운** 패널을 나란히 제공합니다.
- **빠른 문장 표시와 인용** — 의미별 4색 형광펜(`1`~`4` 단축키), 본문 인라인 팝오버, 원클릭 노트 인용 삽입을 지원합니다.
- **데이터 유실 방지** — `ETag`/`If-Match` + `@Version` 낙관적 락으로 동시 수정 덮어쓰기를 차단하고, 충돌 시에도 초안을 유지합니다.
- **외부 글 수집 & 데일리 발행** — SSRF 방어 기반 URL 본문 추출과 **Codex · Dots** 데일리 교양 글 자동 발행 파이프라인을 제공합니다.

---

## 주요 기능

### 1. 리더 & TipTap 실시간 노트 스튜디오
> `글꼴 · 줄간격 · 본문 폭 · 집중 모드(Esc)` + `TipTap v3 라이브 마크다운 (Ctrl+S)`

`# `, `- `, `> `, `**강조**` 등을 입력하는 즉시 읽기 서식으로 변환되며, 백엔드에는 표준 Markdown으로 저장됩니다. 필요할 때 `원문` 모드로 전환하거나 아티클 전체를 `.md` 파일로 내보낼 수 있습니다.

<p align="center">
  <img src="docs/images/02-reader-tiptap.png" alt="리더 화면과 TipTap 실시간 노트 스튜디오" width="100%" />
</p>

<br />

### 2. 의미 기반 4색 형광펜 · 인라인 팝오버
> 단축키 `1` 노랑(핵심 개념) · `2` 초록(근거·사례) · `3` 보라(질문·반론) · `4` 분홍(인상적 문장) · `M` 주석

- 문장을 드래그하면 플로팅 툴바가 열리고, **`+ 노트`** 버튼으로 형광펜 저장과 동시에 우측 노트에 인용 블록을 추가합니다.
- 본문의 기존 형광펜을 클릭하면 바로 위에 **인라인 팝오버**가 열려 색상 변경 · 주석 보기 · 노트 인용 · 삭제를 즉시 처리할 수 있습니다.

<p align="center">
  <img src="docs/images/03-highlight-popover.png" alt="형광펜 인라인 팝오버" width="100%" />
</p>

<br />

### 3. 통합 노트 & 동시 수정 충돌 보호
> `라이브 / 분할 / 원문` 모드 · `#태그` · `[[노트 연결]]` · `412 충돌 비교 패널`

- 아티클 요약과 직접 메모를 한곳에서 관리하고, 로컬 수정 이력(최대 10개)으로 언제든 되돌릴 수 있습니다.
- 두 창에서 같은 노트나 주석을 동시에 수정하면 구버전 저장을 `412`로 차단하고, **작성 중인 초안을 유지한 채** 서버 최신 내용과 비교해 병합·저장할 수 있습니다.

<p align="center">
  <img src="docs/images/04-notes-live.png" alt="통합 노트 라이브 워크스페이스" width="100%" />
</p>

<br />

### 4. 개인 서재 · 외부 URL 본문 추출
> `SSRF 방어` · `UTM 중복 정규화` · `링크 카드 폴백 & 승격` · `커서 기반 통합 검색`

외부 블로그·웹 문서 URL을 붙여 넣으면 본문만 깔끔하게 추출해 리더 글로 저장합니다. 이미지나 추출이 어려운 페이지는 링크 카드로 안전하게 보관할 수 있습니다.

<p align="center">
  <img src="docs/images/05-library-url.png" alt="서재 목록과 외부 URL 가져오기" width="100%" />
</p>

<br />

### 5. 월간 학습 캘린더 & 문장 아카이브
> 일자별 학습 히트맵 · KST(`HH:mm`) 타임라인 · `/passages` 문장 재방문

월별 독서·하이라이트·노트 기록을 한눈에 확인하고, 날짜별 타임라인에서 해당 글과 노트로 바로 이동합니다.

<p align="center">
  <img src="docs/images/06-calendar.png" alt="월간 학습 캘린더" width="100%" />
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

> 인터랙티브 원본: [`docs/architecture.html`](docs/architecture.html)

| 영역 | 기술 스택 | 핵심 특징 |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16.5 · React 19 · Tailwind CSS 4 · TipTap v3 | 뉴트럴 차콜 다크모드 · `1440px`/`360px` 반응형 · 실시간 라이브 마크다운 |
| **Backend** | Spring Boot 3.5 · Java 21 · JPA · QueryDSL | CQRS-lite 분리 · `ETag`/`If-Match` + `@Version` 낙관적 락 · 비관적 행 잠금 |
| **URL Importer** | Java `HttpClient` · Jsoup | 비-트랜잭션 수집 · SSRF 다중 차단 · 2MiB / 10초 / 5홉 제한 |
| **Database** | MySQL 8.0 (Docker Compose) | [`01_schema.sql`](docker/mysql/init/01_schema.sql) 단일 스키마 · `ddl-auto: validate` |
| **Automation** | Codex · Dots · `scripts/publish_daily.py` | 최근 독서 컨텍스트 추출 → 링크 검증 → 초안(`DRAFT`)/발행(`PUBLISHED`) 등록 |

---

## 빠른 시작

> **사전 준비:** Java 21+, Node.js 20+, Docker (또는 로컬 MySQL 8.0)

```bash
# 1. MySQL 8.0 기동 (스키마 · 시드 자동 초기화)
docker compose up -d --wait

# 2. 백엔드 실행 (http://localhost:8080)
cd backend && ./gradlew bootRun        # Windows: .\gradlew.bat bootRun

# 3. 프론트엔드 실행 (http://localhost:3000)
cd frontend && npm install && npm run dev
```

브라우저에서 **`http://localhost:3000`** 으로 접속하면 바로 사용할 수 있습니다.

---

## Codex · Dots 데일리 자동화

Dots에서 매일 생성되는 교양 칼럼을 **웹 원클릭 붙여넣기(A-1)** 또는 **`daily/` 폴더 일괄 동기화(B-1)**로 바로 적재할 수 있습니다.

- **웹에서 바로 발행:** 상단 `URL 추가` → **`Dots 칼럼 붙여넣기`** 탭에 원문을 붙여넣으면 제목·분야·블록·참고 자료(`utm_source` 자동 제거)를 즉시 구조화해 발행합니다.
- **GitHub `daily/` 폴더 자동 동기화:**

```bash
# 1) daily/ 폴더 내 모든 새 Dots 칼럼(.md/.json) 일괄 적재 (중복 발행일 자동 건너뜀)
python scripts/publish_daily.py --sync-dir daily

# 2) 최근 하이라이트·노트 컨텍스트 조회 (Dots/Codex 리서치 입력)
python scripts/publish_daily.py --context

# 3) 초안(DRAFT) 등록 후 승인 발행
python scripts/publish_daily.py --file daily/2026-12-25.md --status DRAFT --check-links
python scripts/publish_daily.py --publish-id 8
```

> 자세한 연동 절차와 프롬프트 템플릿은 [`docs/CODEX_DOTS_DAILY_PIPELINE.md`](docs/CODEX_DOTS_DAILY_PIPELINE.md)를 참고하세요.

---

## 테스트 및 검증

```bash
# 백엔드 전체 단위 · 통합 테스트
cd backend && ./gradlew clean test     # Windows: .\gradlew.bat clean test

# 프론트엔드 린트 · 타입 체크 · 프로덕션 빌드
cd frontend && npm run lint && npx tsc --noEmit && npm run build
```

<details>
<summary><strong>주요 통합 테스트 스위트 및 curl API 검증 예시 보기</strong></summary>

#### 통합 테스트 스위트
- [`Step2ApiIntegrationTest`](backend/src/test/java/com/insightlog/api/Step2ApiIntegrationTest.java) — UTF-16 오프셋·겹침·`clientKey` 멱등성·하이라이트 `428`/`412` 충돌
- [`Step3LibraryIntegrationTest`](backend/src/test/java/com/insightlog/api/Step3LibraryIntegrationTest.java) — 서재 등록·커서 페이징·2-쿼리 통합 검색
- [`Step4UrlImportIntegrationTest`](backend/src/test/java/com/insightlog/api/Step4UrlImportIntegrationTest.java) — URL 본문 추출·SSRF 차단(`422`)·2MiB(`413`)·타임아웃(`504`)·승격
- [`Step7NotesCalendarIntegrationTest`](backend/src/test/java/com/insightlog/api/Step7NotesCalendarIntegrationTest.java) — 노트 CRUD·`If-Match` 낙관적 락·동시 2스레드 경합(`200`/`412`)·캘린더 집계
- [`CuratedArticleAdminIntegrationTest`](backend/src/test/java/com/insightlog/api/CuratedArticleAdminIntegrationTest.java) — 데일리 초안 등록·발행일 중복(`409`)·더미 URL 차단(`400`)·발행 전환

#### `curl` API 확인 예시
```bash
# 헬스 체크
curl -s http://localhost:8080/api/v1/health

# 노트 수정 (If-Match 필수, 구버전이면 412 NOTE_VERSION_CONFLICT)
curl -i -X PATCH http://localhost:8080/api/v1/notes/1 \
  -H "Content-Type: application/json" \
  -H 'If-Match: "1"' \
  -d '{"contentMd":"## 핵심\n- 버전 검증 통과 후 수정"}'

# 외부 URL SSRF 차단 확인 (422 URL_NOT_ALLOWED_SSRF)
curl -i -X POST http://localhost:8080/api/v1/library/entries \
  -H "Content-Type: application/json" \
  -d '{"mode":"URL","url":"http://127.0.0.1:8080/api/v1/health"}'
```

</details>

<details>
<summary><strong>프로젝트 디렉터리 구조 보기</strong></summary>

```text
insight-log/
├── backend/                 # Spring Boot 3.5 · Java 21 · JPA · QueryDSL
│   └── src/main/java/com/insightlog/
│       ├── domain/          # article, highlight, library, note, calendar, category, urlimport, archive
│       └── global/          # error, http(If-Match), auth, common
├── frontend/                # Next.js 16.5 · React 19 · TipTap v3 · Tailwind CSS 4
│   └── src/
│       ├── app/             # /, /articles/[articleId], /library, /notes, /passages, /calendar
│       └── components/      # reader, markdown(LiveMarkdownEditor), notes, library, calendar, theme
├── docker/mysql/init/       # 01_schema.sql, 02_seed.sql
├── scripts/                 # publish_daily.py, archive.py
└── docs/                    # PRD, API_SPEC, ERD, SYSTEM_DESIGN, architecture.html, images/
```

</details>

---

## 설계 문서

[`PRD`](docs/PRD.md) · [`API 명세`](docs/API_SPEC.md) · [`ERD`](docs/ERD.md) · [`시스템 디자인`](docs/SYSTEM_DESIGN.md) · [`데일리 발행 파이프라인`](docs/CODEX_DOTS_DAILY_PIPELINE.md)
