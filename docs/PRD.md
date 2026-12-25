# InsightLog — 제품 요구사항 정의서 (PRD)

- **버전:** v0.3.0 (트랙 A: 카테고리·색상·완독·내보내기 + 통합 노트·캘린더)
- **최종 업데이트:** 2026-12-25
- **저장소:** https://github.com/guseoh/insight-log
- **성격:** 개인 로컬 교양 독서·문장 주석·재방문 아카이브 (로컬 웹 우선, 추후 멀티유저·배포 확장 가능 구조)
- **관련 문서:** [아키텍처 결정 및 진행 현황](DECISIONS_AND_PROGRESS.md) · [ERD](ERD.md) · [API 명세서](API_SPEC.md) · [하네스 규칙](HARNESS.md)

---

## 1. 제품 비전 및 핵심 루프

### 1.1 제품 비전
InsightLog는 호기심을 따라 **인문학·철학·심리학·사회학·정치·국제관계·경제·역사·과학**을 넘나들며 교양을 쌓고, 같은 질문을 여러 관점(교양 칼럼·전문 자료·개인 블로그·책)으로 읽으며 생각을 넓히는 개인 서재다. (초기 관심 범위에서 예술은 제외)

### 1.2 핵심 가치 및 단일 루프
강제 요약 작성, 퀴즈, 출석 체크 같은 학습 압박 장치를 두지 않고 **읽기 흐름을 끊지 않는 단일 핵심 루프**를 첫 버전에서 검증한다.

1. **호기심으로 시작:** 사전 분류나 과제 없이 홈의 예시 칼럼 또는 관심 URL로 즉시 읽기 화면에 진입한다.
2. **다른 관점으로 확장:** 아티클에 연결된 개인 글·전문 자료·책 링크와 연결 이유(`relatedResources`)를 보고 관심 가는 자료로 확장한다.
3. **원하는 만큼만 기록:** 글만 읽고 마칠 수도 있고, 남기고 싶은 문장에 형광펜 표시와 선택적 짧은 주석(최대 1,000자)을 붙인다.
4. **내 표현으로 재방문:** 서재에서 제목·표시 문장·내 주석을 통합 검색해 한 번의 클릭으로 원문의 정확한 구절 위치로 복원한다.

---

## 2. 범위 정의

### 2.1 MVP 포함 범위 (In-Scope · Step 2~5)

| 영역 | 포함 기능 |
| :--- | :--- |
| **홈 (`/`)** | 첫 방문 예시 칼럼(`featuredArticle`), 이어 읽기(`resumeEntry`), 최근 표시(`recentHighlights`), URL 빠른 가져오기 진입점(Step 4) |
| **리더 & 주석 (`/articles/[articleId]`)** | 600~700px 단열 본문, 관련 자료·책 링크 및 연결 이유, 단일 문단 UTF-16 오프셋 형광펜 즉시 저장, 선택적 주석(생성/수정/주석만 제거/표시 전체 삭제 확인), 읽기 위치(`last_block_id`) 자동 저장 및 복원, 키보드 문단 구절 선택 접근성, 장애 복구 UI |
| **서재 & 통합 검색 (`/library`)** | 전체/`READER`/`LINK` 필터, `last_activity_at DESC, id DESC` 커서 페이징, 제목·표시 문장·주석 통합 검색(글당 1카드 + 원문 순서 `matches` 발췌), 원문 구절 점프 및 위치 유실 시 인용 폴백 |
| **URL 가져오기 & 링크 카드 (Step 4)** | 공개 HTTP(S) URL 정규화 및 SHA-256 중복 감지, 2MiB·10초 제한 본문 추출, 리디렉션 매 홉 SSRF 재검사, 네이버 블로그 모바일/iframe 1회 추적 전처리, 추출 실패 시 재시도 또는 `LINK` 카드 저장, 추후 본문 확보 시 동일 `entryId`로 `READER` 승격 |
| **마감 & 검증 (Step 5)** | 360px 모바일 반응형, 키보드 접근성, 입력 보존·412 충돌 안내 UI, 7개 E2E 출시 검증 과제 통과 |

### 2.2 v0.3 확장 범위 — 트랙 A (In-Scope · Step 6~7, DDL 변경 없음)

기존 `01_schema.sql`에 보존된 3개 테이블(`categories`, `notes`, `learning_activity_logs`)과 기존 컬럼(`user_article_states.category_id`, `reading_status`, `completed_at`, `highlights.color_code`)을 그대로 활용해 개인 교양 아카이브의 핵심 확장 기능을 추가한다.

| Step | 영역 | 포함 기능 |
| :--- | :--- | :--- |
| **Step 6** | **커스텀 카테고리** | 카테고리 CRUD(`/api/v1/categories`), 아티클별 카테고리 지정/해제, 서재 카테고리 필터(`?categoryId=`), 카테고리 삭제 시 연결 해제(`ON DELETE SET NULL`) |
| **Step 6** | **아티클 완독 토글** | 읽기 상태 전환(`IN_PROGRESS` ↔ `COMPLETED`), 최초/재진입 완독 시 `completed_at` 기록 및 `ARTICLE_COMPLETED` 활동 로그 적재 |
| **Step 6** | **4색 하이라이트** | 생성·수정 시 `YELLOW`, `GREEN`, `BLUE`, `PINK` 선택 및 색상 변경(주석 보존 PATCH), 생성 시 `HIGHLIGHT_CREATED` 활동 로그 적재 |
| **Step 6** | **Markdown 내보내기** | 리더 화면에서 글 메타데이터 + 핵심 요약 + 생각 질문 + 원문 순서 하이라이트/주석 + 관련 자료를 `.md` 파일로 다운로드 |
| **Step 7** | **통합 노트 (예정)** | 아티클 요약(`ARTICLE_SUMMARY`) 및 독립 직접 메모(`DIRECT_MEMO`) CRUD, `/notes` 화면, `ARTICLE_SUMMARY_SAVED` / `DIRECT_MEMO_SAVED` 활동 로그 |
| **Step 7** | **학습 캘린더 (예정)** | 월별 학습 활동 집계(`GET /api/v1/calendar?month=YYYY-MM`) 및 `/calendar` UI |

### 2.3 후속 범위 (Post-v0.3)
- 다문단 일괄 표시
- 원문 전체 전문 검색, 선택 문장 LLM 설명, AI 자동 생성·추천
- 회원가입·로그인·멀티유저 인증 및 클라우드 배포

> **DB 보존 원칙:** [01_schema.sql](../docker/mysql/init/01_schema.sql)의 기존 9개 테이블 구조를 그대로 유지하며(Flyway 미도입, DDL 변경 없음), Step 6~7에서 `categories`, `notes`, `learning_activity_logs` 3개 테이블을 활성화한다.

---

## 3. 도메인 모델 및 핵심 불변식

상세 컬럼·외래 키·제약 조건은 [ERD.md](ERD.md) 및 [01_schema.sql](../docker/mysql/init/01_schema.sql)을 기준으로 한다.

### 3.1 MVP 핵심 테이블 책임 (6개)

| 테이블 | 핵심 책임 |
| :--- | :--- |
| `users` | 독자 식별 경계 (MVP는 `user_id = 1` 고정) |
| `articles` | 큐레이션 시드(`CURATED`) 및 URL 추출 글(`USER_CUSTOM`)의 메타데이터, `key_takeaways_json`, `reflection_prompts_json`, `related_resources_json` |
| `article_blocks` | 글의 불변 본문 블록(`HEADING`, `PARAGRAPH`, `QUOTE`), `block_order` 순서 및 UTF-16 오프셋 기준 텍스트 (`updated_at` 없음) |
| `library_entries` | 개인 서재 항목 통합(`READER` / `LINK`), URL 정규화·해시 중복 방지, 역정규화 정렬 시각 `last_activity_at` |
| `user_article_states` | `(user_id, article_id)`별 읽기 상태(`IN_PROGRESS`/`COMPLETED`), `last_block_id`, 하이라이트 생성 시 행 잠금 단위 |
| `highlights` | 단일 문단 UTF-16 오프셋 표시, `client_key` 멱등성 키, 선택적 주석 `inline_memo`, 낙관적 락 `version` (`>= 1`) |

### 3.2 도메인 불변식 (반드시 준수)

1. **독자 경계:** MVP는 로컬 단일 사용자(`user_id = 1`)지만 모든 조회·쓰기 경로는 `CurrentUserProvider` 추상화를 경유한다.
2. **본문 불변성:** 발행·저장된 `article_blocks`는 수정하지 않는다. 이는 기존 하이라이트의 UTF-16 오프셋과 `selected_text` 정합성을 유지하기 위한 전제다.
3. **GET 순수성:** `GET /api/v1/articles/{articleId}` 등 모든 GET 요청은 DB 쓰기(INSERT/UPDATE/DELETE)를 발생시키지 않는다. 시드 글의 `library_entries` 연결은 `POST /api/v1/library/entries` (`mode: "SEED"`) 또는 첫 하이라이트 생성 시 수행한다.
4. **UTF-16 오프셋 및 단일 문단 규칙:**
   - 모든 오프셋 `[startOffset, endOffset)`은 Java `String` 및 JavaScript `string`과 동일한 **UTF-16 코드 단위** 기준이다.
   - `block.article.id == articleId` 소속 일치를 검증한다.
   - `0 <= startOffset < endOffset <= block.contentText.length()`를 만족해야 한다.
   - UTF-16 서로게이트 쌍(이모지·보충 문자)의 중간 인덱스를 절단할 수 없다 (`Character.isLowSurrogate(text.charAt(start))` 또는 `Character.isHighSurrogate(text.charAt(end - 1))` 등 경계 검사).
   - `block.contentText.substring(startOffset, endOffset).equals(selectedText)`가 반드시 참이어야 한다.
   - 동일 `(user_id, article_id, block_id)` 내 기존 하이라이트와 범위 겹침을 허용하지 않는다 (`existing.startOffset < newEnd && existing.endOffset > newStart`).
5. **하이라이트 멱등성·동시성·주석 규칙:**
   - 하이라이트 생성은 `user_article_states` 행 비관적 락(`FOR UPDATE`)으로 동일 사용자·글 단위로 직렬화한다.
   - `(user_id, client_key)`가 이미 존재하면 중복 생성하지 않고 기존 하이라이트를 반환(멱등성 보장)한다.
   - 신규 하이라이트 초기 `version = 1`이며, DB `CHECK (version >= 1)` 및 API 계약과 일치시킨다.
   - 하이라이트 수정은 `@Version` + `If-Match`/`ETag`를 강제한다(`If-Match` 누락 시 `428`, 버전 불일치 시 `412`).
   - MVP 기본 색상은 `YELLOW`로 저장한다.
   - `inline_memo`는 선택 입력이며, 앞뒤 공백 제거(`trim`) 후 빈 문자열이면 `null`로 정규화한다. 최대 길이는 **1,000자**(UTF-16 코드 단위 또는 문자 수 기준 명확히 검증)다.
6. **서재 항목 상태 전이 및 활동 시각:**
   - `READER`: `article_id NOT NULL`.
   - `LINK`: `article_id IS NULL` 이며 `source_url`, `url_key_hash` 필수.
   - `LINK` 카드에서 추후 본문 추출에 성공하면 새 서재 항목을 만들지 않고 **동일 `entryId`를 유지한 채 `READER`로 승격**한다.
   - `last_activity_at`은 서재 등록, 읽기 위치 갱신(서재 항목이 이미 존재하는 경우), 하이라이트 생성/수정/삭제, `LINK` → `READER` 승격 시 갱신한다.
7. **노출 상태 정책:**
   - 홈 `featuredArticle`과 리더 기본 진입 대상은 `status = 'PUBLISHED'` 아티클로 제한한다 (`DRAFT`, `ARCHIVED`, 미발행 `SCHEDULED`는 `404 ARTICLE_NOT_FOUND` 반환 — 단, 시드 데이터 5번 `SCHEDULED` 글은 예약 상태 유지).

---

## 4. 화면별 기능 요구사항 및 수용 기준 (AC)

### F1. 홈 (`/`)
- **목적:** 첫 방문자가 사전 설정 없이 즉시 읽기를 시작하고, 재방문자가 읽던 글과 최근 표시로 한 번에 복귀하도록 돕는다.
- **요구사항:**
  - `featuredArticle`: `status = 'PUBLISHED'` AND `source_type = 'CURATED'` 중 최신 `publish_date DESC, id DESC` 1편을 노출한다. 서재가 비어 있어도 바로 읽기 화면으로 이동할 수 있어야 한다.
  - `resumeEntry`: 사용자의 `library_entries` 중 `entry_kind = 'READER'`이고 `last_activity_at DESC, id DESC` 기준 가장 최근 1건이 있을 때 이어 읽기 카드로 노출한다(제목, 카테고리, 마지막 읽기 문단 정보, 하이라이트 수).
  - `recentHighlights`: 사용자의 최근 하이라이트 최대 5건(`created_at DESC, id DESC`)을 인용 문장·주석 미리보기·글 제목과 함께 노출하며, 클릭 시 해당 원문 구절로 점프한다.
  - **URL 빠른 가져오기 진입점 (Step 4):** 홈에서 관심 URL을 입력해 바로 리더/링크 카드로 저장할 수 있는 입력 폼을 제공한다.
- **수용 기준 (AC):**
  - 서재 항목이 0건이어도 홈은 에러 없이 예시 칼럼(`featuredArticle`)을 보여준다.
  - 이어 읽기 카드 클릭 시 해당 아티클의 마지막 읽기 문단으로 복원된다.
  - 최근 표시 카드 클릭 시 해당 아티클의 정확한 하이라이트 구절로 이동한다.

### F2. 리더 & 주석 (`/articles/[articleId]`)
- **목적:** 방해 요소 없는 단열 본문에서 읽고, 문장 표시와 짧은 주석을 흐름 끊김 없이 남긴다.
- **요구사항:**
  - **레이아웃:** 데스크톱 기준 본문 폭 `600px ~ 700px` 단열 읽기 레이아웃. `HEADING`, `PARAGRAPH`, `QUOTE`를 `block_order ASC`로 렌더링한다.
  - **관련 자료 영역 (`relatedResources`):** `PERSONAL_BLOG`(개인 글), `EXPERT_ARTICLE`(전문 자료), `BOOK`(책) 구분 배지, 제목, 저자, 연결 이유(`reason`)를 표시한다. `url`이 있는 경우 새 탭 외부 링크(`target="_blank" rel="noopener noreferrer"`)로 연다.
  - **핵심 요약·생각 질문:** 시드 글에 포함된 `keyTakeaways`, `reflectionPrompts`는 읽기 흐름을 방해하지 않도록 본문 하단 보조 섹션으로 제공한다(강제 입력 UI 없음).
  - **형광펜 즉시 저장:** 단일 문단 내 텍스트를 선택하고 저장 트리거를 누르면 클라이언트가 UUID v4 `clientKey`를 생성해 즉시 저장한다. 네트워크 실패로 재시도할 때는 동일 `clientKey`를 재사용한다. 다문단 선택 시에는 "한 문단씩 선택할 수 있습니다"와 같이 명확히 안내한다.
  - **주석 생명주기:**
    - 저장된 하이라이트 클릭/포커스 시 주석 패널/팝오버를 연다.
    - 주석 생성/수정 시 현재 글자 수 카운터(`n / 1000`)를 표시한다.
    - **주석만 제거:** 형광펜 표시는 유지하고 `inlineMemo`만 `null`로 업데이트한다.
    - **표시 전체 삭제:** 실수 방지를 위한 확인 다이얼로그를 거친 뒤 삭제한다.
  - **읽기 위치 자동 저장 및 복원:** 스크롤 중 화면에 보이는 대표 문단을 디바운스(예: 1초 이상)로 감지해 `PUT /api/v1/articles/{articleId}/reading-position`으로 저장한다. 쿼리 파라미터(`?highlightId=...`)가 없을 때만 마지막 읽기 문단(`lastBlockId`)으로 자동 스크롤한다.
  - **키보드 문단 구절 선택 접근성:** 마우스 드래그 없이도 각 문단에 포커스해 키보드만으로 구절 시작/끝 범위를 선택하고 형광펜을 저장할 수 있어야 한다.
  - **장애 복구 UI:**
    - 저장/수정 네트워크 실패 시 작성 중인 주석 입력값을 버리지 않고 유지하며 재시도 버튼을 제공한다.
    - `412 HIGHLIGHT_VERSION_CONFLICT` 응답 시 조용히 덮어쓰지 않고 충돌 안내와 함께 서버 최신 버전 다시 불러오기 동작을 제공한다.
- **수용 기준 (AC):**
  - 리더 화면 진입(`GET /api/v1/articles/{articleId}`)만으로 DB에 새 행(`library_entries`, `user_article_states`)이 생기지 않는다.
  - 시드 글을 읽고 첫 형광펜을 남기면 `library_entries`가 자동 생성되어 홈과 서재에 나타난다.
  - 한글·영문·이모지가 섞인 문단에서 중복 등장하는 단어를 선택해도 정확한 위치에 형광펜이 복원된다.
  - 이미 표시된 범위와 겹치게 표시를 시도하면 서버가 거부(`409`)하고 사용자가 이해할 수 있는 메시지를 보여준다.

### F3. 서재 & 통합 검색 (`/library`)
- **목적:** 읽은 글과 저장한 링크를 최근 활동순으로 훑고, 내 주석이나 기억나는 문구로 검색해 원문 구절로 즉시 복귀한다.
- **요구사항:**
  - **필터:** `전체(ALL)` / `리더(READER)` / `링크(LINK)` 탭 전환.
  - **정렬 & 페이징:** `last_activity_at DESC, id DESC` 기반 커서 페이징("더 보기" 버튼 또는 스크롤 트리거).
  - **통합 검색 (`q`):** 글 제목(`library_entries.title`), 표시 문장(`highlights.selected_text`), 주석(`highlights.inline_memo`)을 대소문자 구분 없이 검색한다.
  - **글당 1카드 + 원문 순서 발췌:** 같은 글에서 여러 하이라이트가 일치해도 카드는 1장만 노출하며, 카드 안에 일치한 하이라이트 발췌(`matches`)를 `block_order ASC, start_offset ASC` 순서로 묶어 보여준다.
  - **원문 구절 점프 및 위치 유실 폴백:** 카드나 발췌 클릭 시 `/articles/[articleId]?highlightId=...`로 이동해 해당 구절을 스크롤·일시 강조한다. 해당 `highlightId`가 삭제되었거나 본문 내 위치 매핑을 찾을 수 없는 경우 오류 화면으로 떨어지지 않고 인용 폴백 배너/안내(가능하면 검색 발췌 텍스트와 함께 "위치를 찾지 못했습니다")를 표시한다.
  - **시드 서재 추가 & 링크 승격 UI:** `LINK` 카드에는 외부 링크 열기와 "본문 다시 가져오기"(Step 4 `promote`) 버튼을 제공한다.
- **수용 기준 (AC):**
  - 동일 글에 일치하는 하이라이트가 3개 있어도 서재 목록에서는 1장의 카드로 표시되고, 내부에 3개의 발췌가 원문 순서대로 노출된다.
  - 페이지 경계에서 글이 중복되거나 누락되지 않는다.
  - 삭제된 `highlightId` 쿼리로 진입해도 글 읽기가 가능하며 위치 유실 폴백 안내가 표시된다.

### F4. URL 가져오기 & 링크 카드 (Step 4)
- **목적:** 사용자가 발견한 외부 글·블로그 URL을 깨끗한 리더 화면으로 가져오되, 실패나 보안 위험으로부터 시스템을 보호한다.
- **요구사항:**
  - **URL 검증 및 정규화:**
    - `http`, `https` 스킴만 허용한다(그 외 `javascript:`, `file:`, `ftp:` 등 차단).
    - 호스트 소문자화, 기본 포트(`:80`, `:443`) 제거, 프래그먼트(`#...`) 제거, `utm_*`·`fbclid`·`gclid` 등 추적 쿼리 파라미터 제거 및 쿼리 키 정렬, 루트 외 끝 슬래시 통일.
    - 정규화된 URL의 SHA-256 hex(64자)를 `url_key_hash`로 저장해 중복 등록을 방지한다. 이미 등록된 URL이면 새 글을 만들지 않고 기존 서재 항목을 반환·안내한다.
  - **SSRF 방어 및 수집 제한:**
    - 연결 전 호스트명을 DNS 해석해 루프백(`127.0.0.0/8`, `::1`), 사설(`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`), 링크로컬 및 클라우드 메타데이터(`169.254.0.0/16`, `fe80::/10`), 미지정(`0.0.0.0/8`, `::`), 멀티캐스트 등 비공개 IP를 모두 차단한다.
    - HTTP 리디렉션(최대 5홉)마다 `Location` URL에 대해 동일한 스킴·IP 검사를 재수행한다.
    - 응답 본문 스트림은 **최대 2MiB**까지만 읽고 초과 시 중단한다(`413`).
    - 총 수집 타임아웃은 **10초**다(`504`).
    - 추출된 본문은 허용 태그/텍스트 기준 HTML Sanitization을 거쳐 순수 텍스트 `article_blocks`로 변환한다.
  - **네이버 블로그 전처리:**
    - `blog.naver.com` 데스크톱 URL은 모바일 URL(`m.blog.naver.com`) 변환 또는 `mainFrame` iframe(`PostView`) **1회 추적**을 수행한다. 추적 대상 URL 역시 SSRF 검사를 다시 통과해야 한다.
  - **추출 실패 폴백 및 승격:**
    - 본문 추출 실패(`422 URL_EXTRACT_FAILED`), 타임아웃(`504`), 용량 초과(`413`) 시 사용자에게 "다시 시도" 또는 "링크만 저장(`LINK`)" 선택지를 제공한다.
    - 저장된 `LINK` 카드에서 이후 본문 재추출이 성공하면 **동일 `entryId`를 유지한 채 `READER`로 승격**한다.
- **수용 기준 (AC):**
  - `http://127.0.0.1`, `http://169.254.169.254`, 내부 IP로 리디렉션하는 URL은 모두 차단된다.
  - 같은 URL을 `utm_source`만 다르게 두 번 요청해도 서재 항목은 1건만 유지된다.
  - `LINK` 카드 승격 전후 `entryId`가 동일하다.

---

## 5. 비기능 요구사항 및 출시 검증 과제 (E2E Gate)

### 5.1 비기능 요구사항
- **반응형 & 접근성:** 최소 `360px` 모바일 뷰포트에서 가로 스크롤 깨짐이 없어야 하며, 모든 인터랙티브 요소는 키보드로 도달·조작 가능해야 한다.
- **정밀도 & 시간대:** JSON 식별자(`Long`)는 정밀도 손실 방지를 위해 문자열로 직렬화하며, 모든 시각은 KST(`+09:00`) ISO-8601로 반환한다.
- **관측 가능성:** 백엔드 개발/테스트 시 SQL은 p6spy로 확인하며, 서재 목록·검색 쿼리는 `EXPLAIN`으로 Filesort 없는 인덱스 스캔을 검증한다.

### 5.2 7개 출시 검증 과제 (E2E Release Acceptance Gate)

| ID | 검증 과제 | 핵심 통과 기준 | 해당 Step |
| :--- | :--- | :--- | :--- |
| **E2E-1** | 홈 & GET 순수성 & 시드 진입 | 빈 서재 상태 홈 예시 칼럼 노출, `GET /articles/{id}` 호출 후 DB 행 무변화, `POST /library/entries (mode: SEED)` 또는 첫 표시 시 서재 연결 | Step 2·3 |
| **E2E-2** | 단일 문단 형광펜 & 주석 생명주기 | 형광펜 즉시 저장 → 주석 추가 → 주석 수정 → 주석만 제거(형광펜 유지) → 표시 전체 삭제(확인 모달) | Step 2 |
| **E2E-3** | 동시성·멱등성·낙관적 락 & 장애 복구 | 동일 `clientKey` 재전송 시 1건 유지, 겹침 요청 `409`, `If-Match` 누락 `428`, 버전 충돌 `412` + 입력 유지·충돌 안내 UI | Step 2 |
| **E2E-4** | 읽기 위치 저장 & 이어 읽기 복원 | 문단 스크롤 위치 저장 후 재진입 시 복원, 홈 `resumeEntry` 최신 활동순 반영 | Step 2 |
| **E2E-5** | 서재 커서 페이징 & 2-쿼리 검색 & 점프/폴백 | 글당 1카드 + 원문 순서 발췌, 커서 경계 중복/누락 없음, 구절 점프 및 삭제된 `highlightId` 인용 폴백 | Step 3 |
| **E2E-6** | URL 가져오기·SSRF·네이버·승격 | 공개 URL/네이버 블로그 추출, UTM 중복 통합, SSRF/2MiB/10초 차단, 실패 시 `LINK` 저장 후 동일 `entryId`로 `READER` 승격 | Step 4 |
| **E2E-7** | 360px 반응형 & 키보드 접근성 | 360px 뷰포트 가로 깨짐 없음, 마우스 없이 키보드만으로 문단 구절 선택 및 형광펜 저장 가능 | Step 5 |
