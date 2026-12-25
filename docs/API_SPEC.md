# InsightLog — REST API 상세 명세서

- **버전:** v0.3.0
- **최종 업데이트:** 2026-12-25
- **Base URL:** `/api/v1` (로컬 백엔드: `http://localhost:8080`)
- **관련 문서:** [PRD](PRD.md) · [ERD](ERD.md) · [하네스 규칙](HARNESS.md)

---

## 1. 공통 규약

### 1.1 CORS 정책 (로컬 개발)
- 허용 Origin: `http://localhost:3000`
- 허용 메서드: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`
- 허용 헤더: `Content-Type`, `If-Match`, `Accept`
- 노출 헤더: `ETag`

### 1.2 직렬화 규약
- **식별자 (`Long` ID):** JavaScript Number 정밀도 손실을 막기 위해 응답의 모든 ID(`id`, `entryId`, `articleId`, `blockId`, `lastBlockId`, `highlightId`)는 **문자열**(`"1"`)로 직렬화한다 (`@Json` / `ToStringSerializer`). 요청 경로·바디의 ID는 문자열(권장) 또는 숫자 형태를 수신한다.
- **시각 (`DATETIME(6)`):** KST 오프셋을 포함한 ISO-8601 문자열로 반환한다 (`KstTimeConverter`, 예: `"2026-12-25T09:00:00.123456+09:00"` 또는 `"2026-12-25T09:00:00+09:00"`).
- **날짜 (`DATE`):** `"YYYY-MM-DD"` (예: `"2026-12-25"`).
- **Content-Type:** 요청/응답 본문은 `application/json; charset=UTF-8` (`204 No Content` 제외).

### 1.3 동시성 제어 헤더 (`ETag` / `If-Match`)
- `Highlight` 생성(`POST`) 및 수정(`PATCH`) 응답은 반드시 `ETag: "<version>"` 헤더를 포함한다 (예: `ETag: "1"`). 응답 바디에도 정수 `version` 필드를 포함한다.
- `PATCH /api/v1/highlights/{highlightId}`는 `If-Match` 헤더가 **필수**다.
  - 누락 또는 형식 오류(파싱 불가): `428 IF_MATCH_REQUIRED` (파싱 불가 형식은 `400 VALIDATION_ERROR` 또는 `428` 중 일관되게 처리하되 `If-Match` 자체가 없으면 반드시 `428`).
  - 현재 DB 버전과 불일치: `412 HIGHLIGHT_VERSION_CONFLICT` (`details: { "currentVersion": 2 }`).
- `DELETE /api/v1/highlights/{highlightId}`는 `If-Match` 헤더를 **선택**으로 받는다. 전달된 경우 현재 DB 버전과 일치할 때만 삭제하며 불일치 시 `412 HIGHLIGHT_VERSION_CONFLICT`를 반환한다.
- `If-Match` 파싱 시 약한 ETag 접두어(`W/`) 또는 따옴표(`"1"`, `1`)를 허용해 정수 버전으로 정규화한다. 단, 와일드카드(`*`)는 허용하지 않는다.

### 1.4 커서 포맷 (서재 목록·검색)
- 정렬 기준: `last_activity_at DESC, id DESC`
- 커서 페이로드 JSON:
  ```json
  {
    "lastActivityAt": "2026-12-25T09:00:00.123456+09:00",
    "id": "12"
  }
  ```
- 위 JSON을 UTF-8 바이트로 변환한 뒤 **패딩 없는 Base64URL**로 인코딩해 `cursor` 쿼리 파라미터로 전달한다.
- 디코딩·JSON 파싱·필수 필드 누락·날짜/ID 형식 오류가 발생하면 `400 INVALID_CURSOR`를 반환한다.

### 1.5 통일 에러 응답 포맷
모든 4xx / 5xx 응답은 아래 형식을 따른다.

```json
{
  "code": "HIGHLIGHT_VERSION_CONFLICT",
  "message": "다른 창에서 이미 수정된 주석입니다. 최신 내용을 확인해 주세요.",
  "details": {
    "currentVersion": 2
  },
  "retryable": false
}
```

### 1.6 표준 에러 코드 표

| HTTP | `code` | `retryable` | 발생 조건 |
| :--- | :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | `false` | Bean Validation 실패, 필수 필드 누락, `inlineMemo` 1,000자 초과, 잘못된 `mode`/`kind`/`size`, `If-Match` 숫자 형식 오류 |
| `400` | `BLOCK_ARTICLE_MISMATCH` | `false` | 요청한 `blockId`가 `articleId`에 속하지 않음 |
| `400` | `INVALID_OFFSET_RANGE` | `false` | `startOffset < 0`, `endOffset <= startOffset`, 또는 `endOffset > block.contentText.length()` |
| `400` | `SURROGATE_BOUNDARY_VIOLATION` | `false` | UTF-16 서로게이트 쌍 중간을 절단하는 오프셋 |
| `400` | `SELECTED_TEXT_MISMATCH` | `false` | `block.contentText.substring(startOffset, endOffset)`와 `selectedText` 불일치 |
| `400` | `INVALID_CURSOR` | `false` | 커서 문자열 디코딩·파싱·필드 검증 실패 |
| `400` | `INVALID_URL` | `false` | URL 문법 오류 또는 `http`/`https` 외 스킴 |
| `404` | `ARTICLE_NOT_FOUND` | `false` | 아티클 미존재 또는 비노출 상태(`DRAFT`/`ARCHIVED`/`SCHEDULED`) |
| `404` | `BLOCK_NOT_FOUND` | `false` | 문단 블록 미존재 |
| `404` | `HIGHLIGHT_NOT_FOUND` | `false` | 현재 사용자 소유의 하이라이트 미존재 |
| `404` | `LIBRARY_ENTRY_NOT_FOUND` | `false` | 현재 사용자 소유의 서재 항목 미존재 |
| `404` | `CATEGORY_NOT_FOUND` | `false` | 현재 사용자 소유의 카테고리 미존재 |
| `404` | `NOTE_NOT_FOUND` | `false` | 현재 사용자 소유의 노트 미존재 (Step 7) |
| `409` | `HIGHLIGHT_OVERLAP` | `false` | 동일 사용자·글·문단 내 기존 하이라이트와 오프셋 범위가 겹침 |
| `409` | `HIGHLIGHT_CLIENT_KEY_CONFLICT` | `false` | 동일 `clientKey`가 이미 존재하나 `articleId`/`blockId`/`startOffset`/`endOffset`/`selectedText`가 다름 |
| `409` | `LIBRARY_ENTRY_ALREADY_READER` | `false` | 이미 `READER` 상태인 서재 항목에 `promote` 호출 |
| `409` | `CATEGORY_NAME_DUPLICATE` | `false` | 동일 사용자 내 중복 카테고리 이름 |
| `412` | `HIGHLIGHT_VERSION_CONFLICT` | `false` | `If-Match` 버전과 현재 DB `version` 불일치 (`details.currentVersion` 포함) |
| `412` | `NOTE_VERSION_CONFLICT` | `false` | 노트 `If-Match` 버전과 현재 DB `version` 불일치 (`details.currentVersion` 포함) |
| `413` | `URL_FETCH_TOO_LARGE` | `false` | 외부 URL 응답 본문이 2MiB 제한을 초과 |
| `422` | `URL_NOT_ALLOWED_SSRF` | `false` | 비공개·루프백·링크로컬·메타데이터 IP 등 허용되지 않은 대상(리디렉션·iframe 포함) |
| `422` | `URL_EXTRACT_FAILED` | `true` | 외부 URL 접속 실패, HTTP 오류 상태, 또는 본문 추출 불가 |
| `428` | `IF_MATCH_REQUIRED` | `false` | `PATCH` 요청에 필수 `If-Match` 헤더 누락 |
| `504` | `URL_FETCH_TIMEOUT` | `true` | 외부 URL 수집이 10초 제한 시간을 초과 |
| `500` | `INTERNAL_ERROR` | `true` | 처리되지 않은 서버 내부 예외 |

---

## 2. 기반 엔드포인트 (구현 완료)

### 2.1 `GET /api/v1/health`
- **목적:** 백엔드 기동 상태 확인
- **응답 `200 OK`:**
  ```json
  { "status": "OK" }
  ```

---

## 3. Step 2 — 홈 · 리더 · 읽기 위치 · 하이라이트/주석

### 3.1 `GET /api/v1/home`
- **목적:** 홈 화면 데이터 조회 (순수 읽기, DB 쓰기 없음)
- **조회 기준:**
  - `featuredArticle`: `status = 'PUBLISHED'` AND `source_type = 'CURATED'` 중 `publish_date DESC, id DESC` 1건 (없으면 `null`)
  - `resumeEntry`: 현재 사용자의 `library_entries` 중 `entry_kind = 'READER'` 기준 `last_activity_at DESC, id DESC` 1건 (없으면 `null`)
  - `recentHighlights`: 현재 사용자의 `highlights` 중 `created_at DESC, id DESC` 최대 5건
- **응답 `200 OK`:**
  ```json
  {
    "featuredArticle": {
      "id": "1",
      "title": "테세우스의 배: 모든 부품이 바뀌어도 같은 존재인가",
      "subtitle": "시간의 흐름 속에서 대상과 자아의 동일성을 가르는 기준",
      "defaultCategoryName": "철학",
      "estimatedReadMinutes": 6,
      "publishDate": "2026-12-25",
      "relatedResourceCount": 3
    },
    "resumeEntry": {
      "entryId": "1",
      "articleId": "2",
      "title": "기회비용과 매몰비용: 왜 합리적 인간도 손해를 붙잡는가",
      "defaultCategoryName": "경제",
      "lastBlockId": "8",
      "lastActivityAt": "2026-12-24T09:00:00+09:00",
      "highlightCount": 1
    },
    "recentHighlights": [
      {
        "highlightId": "1",
        "articleId": "2",
        "articleTitle": "기회비용과 매몰비용: 왜 합리적 인간도 손해를 붙잡는가",
        "blockId": "8",
        "selectedText": "매몰비용",
        "inlineMemo": "영화표를 샀을 때도 같은 판단을 했었지. 앞으로 얻을 효용만 따져야 한다.",
        "createdAt": "2026-12-24T09:00:00+09:00"
      }
    ]
  }
  ```

### 3.2 `GET /api/v1/articles/{articleId}`
- **목적:** 리더 화면 전체 데이터 조회
- **불변식:** **순수 읽기 전용**. `library_entries`나 `user_article_states`가 없어도 INSERT하지 않고 `null`로 반환한다.
- **노출 조건:** `status = 'PUBLISHED'`만 허용. 미존재 또는 `DRAFT`/`ARCHIVED`/`SCHEDULED`는 `404 ARTICLE_NOT_FOUND`.
- **정렬:** `blocks`는 `blockOrder ASC`, `highlights`는 `blockOrder ASC, startOffset ASC`.
- **응답 `200 OK`:**
  ```json
  {
    "article": {
      "id": "2",
      "title": "기회비용과 매몰비용: 왜 합리적 인간도 손해를 붙잡는가",
      "subtitle": "이미 사라진 비용이 미래의 선택을 왜곡하는 심리적·경제적 메커니즘",
      "defaultCategoryName": "경제",
      "sourceType": "CURATED",
      "publishDate": "2026-12-24",
      "estimatedReadMinutes": 5,
      "keyTakeaways": ["기회비용은 어떤 선택을 함으로써 포기한 대안 중 가장 가치가 큰 것이다."],
      "reflectionPrompts": ["최근 시간이나 돈을 이미 많이 썼다는 이유만으로 계속 붙잡고 있는 일이 있나요?"],
      "relatedResources": [
        {
          "type": "EXPERT_ARTICLE",
          "title": "The Psychology of Sunk Cost (Arkes & Blumer, 1985)",
          "url": "https://doi.org/10.1016/0749-5978(85)90049-4",
          "author": "Hal R. Arkes, Catherine Blumer",
          "reason": "영화표와 시즌권 실험을 통해 매몰비용 효과를 실증한 행동경제학 고전 연구"
        }
      ]
    },
    "blocks": [
      {
        "id": "6",
        "blockOrder": 0,
        "blockType": "HEADING",
        "contentText": "보이지 않는 대가와 이미 사라진 대가"
      }
    ],
    "libraryEntry": {
      "id": "1",
      "entryKind": "READER",
      "sourceUrl": null,
      "sourceAuthor": null,
      "sourcePublishedAt": null,
      "lastActivityAt": "2026-12-24T09:00:00+09:00"
    },
    "readingState": {
      "categoryId": "1",
      "lastBlockId": "8",
      "readingStatus": "IN_PROGRESS",
      "lastReadAt": "2026-12-24T09:00:00+09:00",
      "completedAt": null
    },
    "highlights": [
      {
        "id": "1",
        "blockId": "8",
        "clientKey": "17f84257-6e4f-45ac-9912-f313dd363717",
        "startOffset": 3,
        "endOffset": 7,
        "selectedText": "매몰비용",
        "colorCode": "YELLOW",
        "inlineMemo": "영화표를 샀을 때도 같은 판단을 했었지. 앞으로 얻을 효용만 따져야 한다.",
        "version": 1,
        "createdAt": "2026-12-24T09:00:00+09:00",
        "updatedAt": "2026-12-24T09:00:00+09:00"
      }
    ]
  }
  ```

### 3.3 `PUT /api/v1/articles/{articleId}/reading-position`
- **목적:** 마지막 읽기 문단(`last_block_id`) 저장
- **요청 바디:**
  ```json
  {
    "blockId": "8"
  }
  ```
- **처리 규칙:**
  1. `articleId` 존재·노출 확인(`404 ARTICLE_NOT_FOUND`), `blockId` 존재(`404 BLOCK_NOT_FOUND`) 및 `block.articleId == articleId` 검증(`400 BLOCK_ARTICLE_MISMATCH`).
  2. `user_article_states`가 있으면 갱신, 없으면 생성한다 (`last_block_id`, `last_read_at`).
  3. 기존 `library_entries`가 있으면 `last_activity_at`을 함께 갱신한다. (서재 항목이 없으면 새로 생성하지 않는다.)
- **응답 `200 OK`:**
  ```json
  {
    "articleId": "2",
    "lastBlockId": "8",
    "lastReadAt": "2026-12-25T09:10:00+09:00"
  }
  ```

### 3.4 `POST /api/v1/articles/{articleId}/highlights`
- **목적:** 단일 문단 UTF-16 오프셋 하이라이트(및 선택적 주석) 생성
- **요청 바디:**
  ```json
  {
    "blockId": "8",
    "clientKey": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "startOffset": 3,
    "endOffset": 7,
    "selectedText": "매몰비용",
    "colorCode": "YELLOW",
    "inlineMemo": "선택적 주석 (최대 1,000자)"
  }
  ```
- **필드 제약:**
  - `blockId`: 필수
  - `clientKey`: 필수, 1~64자 (클라이언트는 UUID v4 권장)
  - `startOffset`, `endOffset`: 필수 정수
  - `selectedText`: 필수, 비어 있지 않음
  - `colorCode`: 선택(`YELLOW` | `GREEN` | `BLUE` | `PINK`, 기본값 `YELLOW`)
  - `inlineMemo`: 선택, `trim()` 후 빈 문자열이면 `null`로 정규화, 최대 1,000자
- **처리 순서 (트랜잭션 내):**
  1. 아티클 노출 확인(`404 ARTICLE_NOT_FOUND`) 및 문단 조회·소속 확인(`404 BLOCK_NOT_FOUND`, `400 BLOCK_ARTICLE_MISMATCH`).
  2. `(userId, articleId)`에 대한 `user_article_states` 확보 후 **비관적 행 잠금(`SELECT ... FOR UPDATE`)** 획득.
     - 행이 최초 없는 경우 동시 생성 충돌에 대비해 생성/유니크 충돌 재조회로 직렬화한다.
  3. `(userId, clientKey)` 기존 행 조회:
     - 존재하고 `articleId`, `blockId`, `startOffset`, `endOffset`, `selectedText`가 일치하면 **`200 OK` + `ETag: "<version>"`**으로 기존 하이라이트를 멱등 반환한다.
     - 존재하나 대상 범위/텍스트가 다르면 `409 HIGHLIGHT_CLIENT_KEY_CONFLICT`.
  4. 오프셋 범위 검증(`400 INVALID_OFFSET_RANGE`), UTF-16 서로게이트 쌍 경계 검증(`400 SURROGATE_BOUNDARY_VIOLATION`), 원문 부분문자열 일치 검증(`400 SELECTED_TEXT_MISMATCH`).
  5. 동일 `(userId, articleId, blockId)` 겹침 검사(`existing.startOffset < endOffset && existing.endOffset > startOffset`) → 겹치면 `409 HIGHLIGHT_OVERLAP`.
  6. `highlights` 저장 (`colorCode = YELLOW`, `version = 1`).
  7. `library_entries`가 없으면 시드 글용 `READER` 항목을 자동 생성하고, 있으면 `last_activity_at`을 갱신한다.
- **응답:**
  - 신규 생성: **`201 Created`** + Header `ETag: "1"`
  - 멱등 재요청: **`200 OK`** + Header `ETag: "<version>"`
  ```json
  {
    "id": "2",
    "articleId": "2",
    "blockId": "8",
    "clientKey": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    "startOffset": 3,
    "endOffset": 7,
    "selectedText": "매몰비용",
    "colorCode": "YELLOW",
    "inlineMemo": "선택적 주석",
    "version": 1,
    "createdAt": "2026-12-25T09:12:00+09:00",
    "updatedAt": "2026-12-25T09:12:00+09:00"
  }
  ```

### 3.5 `PATCH /api/v1/highlights/{highlightId}`
- **목적:** 하이라이트 주석(`inlineMemo`) 생성·수정·제거(주석만 제거) 및 색상(`colorCode`) 변경
- **필수 헤더:** `If-Match: "1"` (누락 시 `428 IF_MATCH_REQUIRED`)
- **요청 바디:**
  ```json
  {
    "inlineMemo": "수정된 주석",
    "colorCode": "GREEN"
  }
  ```
  - 두 필드 모두 선택적이며, 전달된 필드만 갱신한다.
  - `{"colorCode": "GREEN"}`처럼 `inlineMemo` 키를 생략하면 기존 주석을 그대로 보존한다.
  - `{"inlineMemo": null}` 또는 공백 문자열을 명시하면 형광펜 표시와 색상을 유지한 채 **주석만 제거**한다.
- **처리 규칙:**
  1. 현재 사용자 소유 하이라이트 조회(`404 HIGHLIGHT_NOT_FOUND`).
  2. `If-Match` 파싱 및 현재 `version` 일치 검사 (불일치 시 `412 HIGHLIGHT_VERSION_CONFLICT` + `details.currentVersion`).
  3. 변경 감지로 `inlineMemo` 갱신 및 `@Version` 증가(동시 수정 충돌 시 JPA `OptimisticLockException` 역시 `412`로 매핑).
  4. 해당 글의 `library_entries.last_activity_at` 갱신.
  - **참고:** `inlineMemo`가 기존 값과 동일해 DB UPDATE가 발생하지 않아 Hibernate가 `version`을 올리지 않는 경우에도 현재 `ETag`와 `200 OK`를 일관 반환한다.
- **응답 `200 OK`** + Header `ETag: "2"` (바디 구조는 3.4와 동일)

### 3.6 `DELETE /api/v1/highlights/{highlightId}`
- **목적:** 하이라이트(및 연결된 주석) 전체 삭제
- **선택 헤더:** `If-Match: "2"` (전달된 경우 불일치 시 `412 HIGHLIGHT_VERSION_CONFLICT`)
- **처리 규칙:**
  1. 현재 사용자 소유 하이라이트 조회(`404 HIGHLIGHT_NOT_FOUND`).
  2. `If-Match` 전달 시 버전 검증.
  3. 행 삭제 및 해당 글의 `library_entries.last_activity_at` 갱신.
- **응답:** **`204 No Content`**

---

## 4. Step 3 — 서재 등록 · 커서 목록 · 2-쿼리 통합 검색

### 4.1 `POST /api/v1/library/entries`
- **목적:** 서재 항목 등록 (Discriminated Union `mode`)
- **요청 바디 3종:**
  1. **`mode: "SEED"` (Step 3):** 시드 아티클을 서재에 명시적으로 연결
     ```json
     { "mode": "SEED", "articleId": "1" }
     ```
     - 신규 연결: `201 Created`, 이미 존재: `200 OK` (멱등 반환).
     - `articleId` 미존재/비노출: `404 ARTICLE_NOT_FOUND`.
  2. **`mode: "URL"` (Step 4):** 공개 URL 본문 추출 후 `READER` 서재 항목 생성
     ```json
     { "mode": "URL", "url": "https://example.com/post?utm_source=test" }
     ```
     - URL 정규화 및 `url_key_hash` 중복 확인 → 이미 있으면 `200 OK`로 기존 항목 반환.
     - 본문 추출 성공 시 `articles`(USER_CUSTOM) + `article_blocks` + `library_entries(READER)` 생성 후 `201 Created`.
     - 차단/실패: `400 INVALID_URL`, `413 URL_FETCH_TOO_LARGE`, `422 URL_NOT_ALLOWED_SSRF`, `422 URL_EXTRACT_FAILED`, `504 URL_FETCH_TIMEOUT`.
  3. **`mode: "LINK"` (Step 4):** 본문 없이 링크 카드만 저장
     ```json
     { "mode": "LINK", "url": "https://example.com/post", "title": "저장할 글 제목" }
     ```
     - URL 정규화 및 `url_key_hash` 중복 확인 → 이미 있으면 `200 OK`로 기존 항목 반환.
     - 신규 저장 시 `201 Created` (`entryKind: "LINK"`).
- **응답 바디 (`201 Created` 또는 `200 OK`):**
  ```json
  {
    "created": true,
    "entry": {
      "entryId": "2",
      "entryKind": "READER",
      "articleId": "1",
      "title": "테세우스의 배: 모든 부품이 바뀌어도 같은 존재인가",
      "defaultCategoryName": "철학",
      "sourceUrl": null,
      "sourceAuthor": null,
      "sourcePublishedAt": null,
      "lastActivityAt": "2026-12-25T09:20:00+09:00",
      "highlightCount": 0,
      "lastBlockId": null
    }
  }
  ```

### 4.2 `GET /api/v1/library/entries`
- **목적:** 서재 목록 조회 및 통합 검색 (커서 페이징)
- **쿼리 파라미터:**
  - `kind`: `ALL`(기본) | `READER` | `LINK`
  - `categoryId`: 선택 커스텀 카테고리 ID (`user_article_states.category_id` 기준 `EXISTS` 필터)
  - `q`: 선택 검색어 (앞뒤 공백 제거, 빈 문자열은 전체 목록 취급)
  - `cursor`: 선택 커서 (1.4 규약)
  - `size`: 기본 `20`, 허용 범위 `1 ~ 50` (범위 밖은 `400 VALIDATION_ERROR`)
- **2-쿼리 실행 계약 (`q` 존재 시):**
  1. **Query 1 (1차 커서 페이징):** `library_entries` 기준으로 `(user_id, last_activity_at DESC, id DESC)` 인덱스를 사용해 `kind` 필터, 커서 조건, 그리고 **`title LIKE %q% OR EXISTS (SELECT 1 FROM highlights h WHERE h.user_id = le.user_id AND h.article_id = le.article_id AND (h.selected_text LIKE %q% OR h.inline_memo LIKE %q%))`** 조건으로 `size + 1`건을 조회한다. 글당 1카드가 보장된다.
  2. **Query 2 (2차 배치 매칭 조회):** Query 1 결과의 `articleId` 목록(`!= null`)에 대해 `q`가 일치하는 `highlights`와 `article_blocks.block_order`를 **1회 배치 조회**하여 `block_order ASC, start_offset ASC` 순서로 카드의 `matches[]`에 조립한다.
  - `highlightCount` 및 `lastBlockId`도 선택된 페이지의 `articleId` 목록 기준 배치 조회로 조립한다(N+1 금지).
- **응답 `200 OK`:**
  ```json
  {
    "items": [
      {
        "entryId": "1",
        "entryKind": "READER",
        "articleId": "2",
        "title": "기회비용과 매몰비용: 왜 합리적 인간도 손해를 붙잡는가",
        "defaultCategoryName": "경제",
        "categoryId": "1",
        "categoryName": "경제",
        "categoryColorHex": "#2563EB",
        "sourceUrl": null,
        "sourceAuthor": null,
        "sourcePublishedAt": null,
        "lastActivityAt": "2026-12-24T09:00:00+09:00",
        "highlightCount": 1,
        "lastBlockId": "8",
        "matchedInTitle": false,
        "matches": [
          {
            "highlightId": "1",
            "blockId": "8",
            "blockOrder": 2,
            "startOffset": 3,
            "endOffset": 7,
            "selectedText": "매몰비용",
            "inlineMemo": "영화표를 샀을 때도 같은 판단을 했었지. 앞으로 얻을 효용만 따져야 한다."
          }
        ]
      }
    ],
    "nextCursor": null,
    "hasNext": false
  }
  ```

---

## 5. Step 4 — 링크 카드 승격

### 5.1 `POST /api/v1/library/entries/{entryId}/promote`
- **목적:** 기존 `LINK` 서재 항목의 `source_url`을 재추출해 **동일 `entryId`를 유지한 채 `READER`로 승격**
- **요청 바디:** 없음
- **처리 규칙:**
  1. 현재 사용자 소유 서재 항목 조회(`404 LIBRARY_ENTRY_NOT_FOUND`).
  2. `entryKind == READER`이면 `409 LIBRARY_ENTRY_ALREADY_READER`.
  3. `sourceUrl`에 대해 URL 가져오기와 동일한 SSRF·2MiB·10초·네이버 블로그 전처리 수행.
  4. 성공 시 `articles`(USER_CUSTOM) + `article_blocks` 생성 후 기존 `library_entries` 행을 `promoteToReader(...)`로 업데이트한다(`last_activity_at` 갱신).
- **응답 `200 OK`:**
  ```json
  {
    "entryId": "5",
    "entryKind": "READER",
    "articleId": "6",
    "title": "추출된 글 제목",
    "defaultCategoryName": "미분류",
    "sourceUrl": "https://example.com/post",
    "sourceAuthor": "작성자",
    "sourcePublishedAt": "2026-12-20",
    "lastActivityAt": "2026-12-25T10:00:00+09:00",
    "highlightCount": 0,
    "lastBlockId": null
  }
  ```
- **실패 응답:** `413 URL_FETCH_TOO_LARGE`, `422 URL_NOT_ALLOWED_SSRF`, `422 URL_EXTRACT_FAILED`, `504 URL_FETCH_TIMEOUT` (기존 `LINK` 행은 손상 없이 유지).

---

## 6. Step 6 — 커스텀 카테고리 · 완독 토글 · Markdown 내보내기 (v0.3.0)

### 6.1 `GET /api/v1/categories`
- **목적:** 현재 사용자의 커스텀 카테고리 목록 조회 (`sort_order ASC, id ASC`, 순수 읽기)
- **응답 `200 OK`:** `CategoryItem[]` (`{ id, name, colorHex, sortOrder }`)

### 6.2 `POST /api/v1/categories`
- **목적:** 커스텀 카테고리 생성
- **요청 바디:** `{ "name": "심리학", "colorHex": "#0EA5E9", "sortOrder": 4 }` (`name`: trim 후 1~50자, `colorHex`: `^#[0-9A-Fa-f]{6}$`, `sortOrder`: 선택·기본 `0`)
- **오류:** 이름 중복 시 `409 CATEGORY_NAME_DUPLICATE`
- **응답 `201 Created`:** `CategoryItem`

### 6.3 `PATCH /api/v1/categories/{categoryId}`
- **목적:** 커스텀 카테고리 이름·색상·정렬 순서 수정
- **요청 바디:** `{ "name"?, "colorHex"?, "sortOrder"? }` (전달된 필드만 갱신)
- **오류:** 미존재 `404 CATEGORY_NOT_FOUND`, 이름 중복 `409 CATEGORY_NAME_DUPLICATE`
- **응답 `200 OK`:** `CategoryItem`

### 6.4 `DELETE /api/v1/categories/{categoryId}`
- **목적:** 커스텀 카테고리 삭제 (`ON DELETE SET NULL`로 연결된 읽기 상태·노트·활동 로그의 `category_id` 자동 해제)
- **오류:** 미존재 `404 CATEGORY_NOT_FOUND`
- **응답:** `204 No Content`

### 6.5 `PUT /api/v1/articles/{articleId}/category`
- **목적:** 아티클의 사용자 커스텀 카테고리 지정 또는 해제(`categoryId: null`)
- **요청 바디:** `{ "categoryId": "1" }` (해제 시 `{ "categoryId": null }`)
- **처리 규칙:** `articleId` 노출 확인(`404 ARTICLE_NOT_FOUND`), `categoryId != null`일 때 소유 카테고리 존재 확인(`404 CATEGORY_NOT_FOUND`), `user_article_states` 행 확보(`READ_COMMITTED` + `acquireLock`) 후 `category_id` 갱신.
- **응답 `200 OK`:** `{ "articleId": "2", "categoryId": "1" }`

### 6.6 `PUT /api/v1/articles/{articleId}/reading-status`
- **목적:** 아티클 완독 상태 전환 (`IN_PROGRESS` ↔ `COMPLETED`)
- **요청 바디:** `{ "readingStatus": "COMPLETED" }`
- **처리 규칙:** `user_article_states` 락 확보 후 상태 전환. `COMPLETED`로 전이될 때만 `completed_at = now`를 설정하고 `ARTICLE_COMPLETED` 학습 활동 로그를 기록한다(이미 `COMPLETED`이면 중복 로그를 남기지 않음). `IN_PROGRESS`로 되돌리면 `completed_at = null`.
- **응답 `200 OK`:** `{ "articleId": "2", "readingStatus": "COMPLETED", "completedAt": "2026-12-25T10:00:00+09:00" }`

### 6.7 `GET /api/v1/articles/{articleId}/export/markdown`
- **목적:** 아티클 메타데이터·핵심 요약·생각 질문·원문 순서 하이라이트/주석·관련 자료를 Markdown 파일로 내보내기 (순수 읽기)
- **응답 `200 OK`:**
  - `Content-Type: text/markdown; charset=UTF-8`
  - `Content-Disposition: attachment; filename="article-{articleId}.md"`
  - 본문: UTF-8 Markdown 텍스트

---

## 7. Step 7 — 통합 노트 · 월간 학습 캘린더 (v0.3.0)

### 7.1 `GET /api/v1/notes`
- **목적:** 사용자의 통합 노트(`ARTICLE_SUMMARY` / `DIRECT_MEMO`) 목록 조회 (`updated_at DESC, id DESC`, 순수 읽기)
- **쿼리 파라미터:** `type`(선택: `ARTICLE_SUMMARY` | `DIRECT_MEMO`), `categoryId`(선택)
- **응답 `200 OK`:** `NoteItem[]` (`{ id, articleId, articleTitle, categoryId, categoryName, categoryColorHex, noteType, title, contentMd, recordedDate, version, createdAt, updatedAt }`)

### 7.2 `POST /api/v1/notes`
- **목적:** 독립 직접 메모(`DIRECT_MEMO`) 생성 및 `DIRECT_MEMO_SAVED` 활동 로그 기록
- **요청 바디:** `{ "title": "제목", "contentMd": "마크다운 본문", "categoryId": "3", "recordedDate": "2026-12-25" }` (`categoryId`, `recordedDate` 선택; 미입력 시 `recordedDate`는 KST 오늘)
- **오류:** 존재하지 않는 `categoryId` 시 `404 CATEGORY_NOT_FOUND`
- **응답 `201 Created` + `ETag: "1"`:** `NoteItem`

### 7.3 `GET /api/v1/notes/{noteId}` · `PATCH /api/v1/notes/{noteId}` · `DELETE /api/v1/notes/{noteId}`
- `GET`: 단건 노트 조회 (순수 읽기, `ETag: "<version>"` 헤더 포함, 미존재 `404 NOTE_NOT_FOUND`)
- `PATCH`: 필수 `If-Match: "<version>"` 헤더 검증(누락 시 `428 IF_MATCH_REQUIRED`, 불일치 시 `412 NOTE_VERSION_CONFLICT` + `details.currentVersion`). `{ "title"?, "contentMd"?, "categoryId"?, "recordedDate"? }` 부분 수정 (`categoryId` 키 생략 시 기존 유지, `null` 명시 시 해제). 수정 시 `ETag` 갱신 및 유형에 따라 `DIRECT_MEMO_SAVED` 또는 `ARTICLE_SUMMARY_SAVED` 로그 기록(충돌 실패 시 DB·로그 미변경).
- `DELETE`: 선택적 `If-Match` 헤더 검증(불일치 시 `412 NOTE_VERSION_CONFLICT`), 노트 삭제 (`204 No Content`, 미존재 `404 NOTE_NOT_FOUND`)

### 7.4 `GET` / `PUT` / `DELETE /api/v1/articles/{articleId}/summary`
- `GET`: 발행된 아티클의 요약 노트 조회 (순수 읽기, `200 OK` `{ "note": NoteItem | null }`)
- `PUT`: 선택적 `If-Match` 헤더 검증(기존 요약 수정 시 불일치하면 `412 NOTE_VERSION_CONFLICT`), `{ "title"?, "contentMd" }`로 `ARTICLE_SUMMARY` Upsert (`title` 생략 시 아티클 제목 사용). `user_article_states` 락으로 최초 생성 경합 직렬화, `library_entries` 자동 연결·활동 시각 갱신, `ARTICLE_SUMMARY_SAVED` 로그 기록 (`200 OK` + `ETag` `NoteItem`).
- `DELETE`: 해당 아티클 요약 노트 삭제 (`204 No Content`, 미존재 `404 NOTE_NOT_FOUND`).

### 7.6 `GET /api/v1/articles` (v0.4.0)
- **목적:** 홈 아티클 카탈로그 및 `Ctrl+K` 빠른 검색용 발행 큐레이션 아티클 목록 조회 (`publish_date DESC, id DESC`, 순수 읽기)
- **응답 `200 OK`:** `PublishedArticleSummary[]` (`{ id, title, subtitle, defaultCategoryName, estimatedReadMinutes, publishDate, relatedResourceCount }`)

### 7.5 `GET /api/v1/calendar?month=YYYY-MM`
- **목적:** 월별 학습 활동 집계 및 일자별 상세 활동 목록 조회 (순수 읽기)
- **쿼리 파라미터:** `month`(선택, `YYYY-MM`, 미입력 시 KST 현재 월; 형식 오류 시 `400 VALIDATION_ERROR`)
- **응답 `200 OK`:**
  ```json
  {
    "month": "2026-12",
    "activeDays": 1,
    "totalActivities": 1,
    "days": [
      {
        "date": "2026-12-24",
        "totalCount": 1,
        "countsByType": { "DIRECT_MEMO_SAVED": 1 },
        "activities": [
          {
            "id": "1",
            "activityDate": "2026-12-24",
            "activityType": "DIRECT_MEMO_SAVED",
            "targetType": "DIRECT_MEMO",
            "targetId": "1",
            "targetTitle": "독서 메모: 질문을 먼저 품고 읽는 습관",
            "categoryId": "3",
            "categoryName": "철학",
            "categoryColorHex": "#7C3AED",
            "createdAt": "2026-12-24T09:00:00+09:00"
          }
        ]
      }
    ]
  }
  ```

## 개인 아카이브 조회

- `GET /api/v1/archive/progress`는 현재 사용자의 읽기 상태가 있는 글마다 `articleId`(문자열), `status`(UNREAD, IN_PROGRESS, COMPLETED), `percent`(0~100)를 반환한다. 마지막 문단까지의 개수 비율을 사용하며 완독 전에는 99%까지만 표시한다.
- `GET /api/v1/archive/passages`는 현재 사용자의 발행 글 표시를 최신순 배열로 반환한다. `revisit=true`이면 오래된 순으로 최대 20개를 조회한다. 각 항목은 문자열 ID인 `highlightId`, `articleId`, `blockId`와 `articleTitle`, `selectedText`, `inlineMemo`, `color`, `createdAt`(+09:00)을 포함한다.
