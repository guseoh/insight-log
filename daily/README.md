# `daily/` 데일리 칼럼 동기화 폴더

Dots / Codex가 매일 **하루 두 편(오후 7시 KST)** 생성한 교양 칼럼을 분야별 슬러그가 포함된 파일명으로 이 폴더에 저장하면, 로컬에서 누락된 글만 InsightLog DB에 자동 적재할 수 있습니다.

## 파일명 규칙 (하루 2편 독립 저장)

```text
daily/2026-12-26-philosophy.md
daily/2026-12-26-psychology.md
```

- 지원 슬러그 매핑: `philosophy`(철학), `psychology`(심리학), `economics`(경제), `humanities`(인문학), `politics`(정치와 정부), `science`(과학), `history`(역사), `tech`(기술), `art`(예술), `sociology`(사회학), `literature`(문학), `international`(국제관계)
- DB 중복 방지 기준은 **`(publish_date, default_category_name)`** 조합이므로, 같은 날짜라도 분야가 다르면 각각 독립 아티클로 등록됩니다.
- 본문 내 `![캡션](https://...)` 마크다운 이미지는 `IMAGE` 블록으로 자동 파싱되어 리더 화면에 렌더링됩니다.

## 동기화 실행

```bash
python scripts/publish_daily.py --sync-dir daily
```
