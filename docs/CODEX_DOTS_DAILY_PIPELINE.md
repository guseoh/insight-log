# Codex + Dots 데일리 교양 글 자동 발행 파이프라인

InsightLog의 큐레이션 아티클 관리 API(`POST /api/v1/admin/articles`, `PATCH /api/v1/admin/articles/{id}/publish`)와 [`scripts/publish_daily.py`](../scripts/publish_daily.py)를 이용해 매일 아침 맞춤형 교양 글을 자동 작성·검증·등록하는 워크플로 가이드입니다.

## 1. 아키텍처 역할 분담

1. **Dots (매일 스케줄 트리거 & 컨텍스트 수집)**
   - 매일 지정 시각(예: `06:30 KST`)에 `python scripts/publish_daily.py --context`를 실행해 기존 발행 제목, 최근 하이라이트 10건, 최근 노트 5건을 수집합니다.
   - 기존 글과 중복되지 않으면서 사용자의 최근 관심사와 이어지는 오늘의 교양 주제 1건을 선정하고 검증된 1차 자료(학술 논문·백과·신뢰할 수 있는 에세이)를 조사합니다.
2. **Codex (구조화 집필 & 링크 검증 & 등록)**
   - 조사 결과를 아래 JSON 스키마로 작성하고, `python scripts/publish_daily.py --file daily.json --status DRAFT --check-links`로 등록합니다.
   - 백엔드는 발행일 중복(`409 ARTICLE_PUBLISH_DATE_DUPLICATE`)과 더미 URL(`example.*`)을 자동 차단하며, `--check-links` 옵션이 실제 HTTP 2xx 접속 여부를 사전 확인합니다.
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
