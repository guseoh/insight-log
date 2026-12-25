# `daily/` 데일리 칼럼 동기화 폴더

Dots / Codex가 매일 생성한 교양 칼럼을 `YYYY-MM-DD.md` (또는 `YYYY-MM-DD.json`) 형식으로 이 폴더에 저장하면, 로컬에서 아래 명령 한 줄로 누락된 글만 InsightLog DB에 자동 적재할 수 있습니다.

```bash
python scripts/publish_daily.py --sync-dir daily
```

- 이미 등록된 `publishDate`는 `SKIPPED`로 안전하게 건너뜁니다.
- Dots 원문 텍스트의 `1. 분야 | 소제목`, `마무리`, `같이 읽을 자료`와 `?utm_source=chatgpt.com` 링크 파라미터를 자동으로 구조화·정제합니다.
