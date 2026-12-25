# Codex + Dots 데일리 교양 글 자동 발행 파이프라인

InsightLog의 큐레이션 아티클 관리 API(`POST /api/v1/admin/articles`, `PATCH /api/v1/admin/articles/{id}/publish`)와 [`scripts/publish_daily.py`](../scripts/publish_daily.py)를 이용해 매일 아침 맞춤형 교양 글을 자동 작성·검증·등록하는 워크플로 가이드입니다.

## 1. 아키텍처 역할 분담

1. **Dots (매일 오후 7시 KST 스케줄 트리거 & 하루 2편 리서치)**
   - 매일 `19:00 KST`에 서로 다른 두 분야(예: 철학 + 심리학)의 교양 칼럼을 각각 독립 파일로 생성해 `daily/YYYY-MM-DD-<category-slug>.md`로 저장합니다.
   - 예시: `daily/2026-12-26-philosophy.md`, `daily/2026-12-26-psychology.md`
2. **Codex / `publish_daily.py` (파싱 · 링크 검증 · 일괄 동기화)**
   - `python scripts/publish_daily.py --sync-dir daily --check-links`로 `daily/` 폴더의 새 칼럼을 일괄 등록합니다.
   - 백엔드는 **`(publish_date, default_category_name)`** 조합으로 중복을 검증하므로 같은 날짜라도 분야가 다르면 하루 2편 이상 독립 등록되며, 본문 내 `![캡션](https://...)` 마크다운 이미지는 `IMAGE` 블록으로 자동 저장·렌더링됩니다.
   - 기존 로컬 DB 볼륨을 유지한 채 업그레이드하는 경우 아래 DDL을 1회 적용하세요:
     ```sql
     ALTER TABLE articles DROP INDEX uk_articles_publish_date,
       ADD CONSTRAINT uk_articles_publish_date_category UNIQUE (publish_date, default_category_name);
     ALTER TABLE article_blocks DROP CHECK chk_article_blocks_type,
       ADD CONSTRAINT chk_article_blocks_type CHECK (block_type IN ('HEADING', 'PARAGRAPH', 'QUOTE', 'IMAGE'));
     ```
3. **Human-in-the-Loop 발행 승인**
   - 초안(`DRAFT`) 검토 후 `python scripts/publish_daily.py --publish-id <id>`로 즉시 발행하거나, 완전 자동화가 필요할 때 `--status PUBLISHED`로 당일 자동 공개합니다.

## 2. 요청 JSON 스키마 (`POST /api/v1/admin/articles`)

```json
{
  "title": "글 제목 (최대 200자)",
  "subtitle": "부제목 (선택, 최대 300자)",
  "defaultCategoryName": "철학",
  "status": "DRAFT",
  "publishDate": "2026-12-26",
  "estimatedReadMinutes": 6,
  "blocks": [
    { "blockType": "HEADING", "contentText": "소제목" },
    { "blockType": "PARAGRAPH", "contentText": "본문 문단..." },
    { "blockType": "IMAGE", "contentText": "![도식 설명](https://upload.wikimedia.org/...)" },
    { "blockType": "QUOTE", "contentText": "핵심 인용구" }
  ],
  "keyTakeaways": [
    "핵심 논점 1",
    "핵심 논점 2"
  ],
  "reflectionPrompts": [
    "독자가 스스로에게 던져볼 사유의 질문"
  ],
  "relatedResources": [
    {
      "type": "EXPERT_ARTICLE",
      "title": "실제 검증된 자료 제목",
      "url": "https://plato.stanford.edu/...",
      "author": "저자명",
      "reason": "추천 이유"
    }
  ]
}
```

## 3. Codex / Dots 상시 지침 예시

> 매일 06:30 KST에 `python scripts/publish_daily.py --context`를 실행해 기존 제목과 최근 하이라이트를 확인한 뒤, 중복되지 않는 교양 주제 1편(1,800~2,500자, HEADING/PARAGRAPH/QUOTE 6~9블록, 핵심 논점 3개, 사유의 질문 2개, 실제 접속 가능한 참고 자료 2~3건)을 JSON으로 작성하라. `example.*` 더미 URL은 절대 사용하지 말고 `python scripts/publish_daily.py --file daily.json --status DRAFT --check-links`로 초안을 등록한 뒤 결과를 보고하라.
