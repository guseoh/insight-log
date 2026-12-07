# Insight Log ERD

[MySQL 초기 스키마](../docker/mysql/init/01_schema.sql) 기준으로 서재와 리더에 연결된 **7개 테이블과 11개 외래 키 관계**를 한 장에 표시했다. MVP에서는 독자 ID로 `1`을 사용하며, 각 사용자의 데이터는 `user_id`로 구분한다.

[![Insight Log ERD. 사용자, 글, 본문 블록, 서재, 읽기 상태, 하이라이트, 카테고리의 컬럼과 관계](ERD.svg)](ERD.svg)

[ERD 원본 SVG 열기](ERD.svg). 확대해도 컬럼명과 관계선이 선명하게 유지된다.

## 주요 제약

| 테이블 | DB 제약 | 의미 |
| --- | --- | --- |
| `library_entries` | `UNIQUE (user_id, article_id)`, `UNIQUE (user_id, url_key_hash)` | 같은 사용자가 같은 글이나 같은 URL 해시를 중복 등록하지 못한다. `READER`는 `article_id`가 필수이고, `LINK`는 `article_id`가 NULL이며 `source_url`과 `url_key_hash`가 필수다. |
| `article_blocks` | `UNIQUE (article_id, block_order)`, `CHECK (block_order >= 0)` | 글 안에서 문단 위치가 겹치지 않는다. |
| `user_article_states` | `UNIQUE (user_id, article_id)` | 읽기 상태는 사용자와 글의 조합마다 최대 1개다. `article_id`는 글을 가리키며 `last_block_id`는 마지막으로 읽은 문단을 선택적으로 가리킨다. |
| `highlights` | `UNIQUE (user_id, client_key)`, `CHECK (start_offset >= 0 AND end_offset > start_offset)`, `CHECK (version >= 1)` | 오프셋 기본 범위를 검사하고, 같은 사용자의 동일 요청 키로 중복 행이 생성되는 것을 막는다. 버전은 1부터 사용한다. |
| `categories` | `UNIQUE (user_id, name)` | 사용자별로 카테고리 이름이 고유하다. |

MySQL의 복합 고유 키는 NULL을 포함하는 행을 여러 개 허용한다. 예를 들어 `article_id`가 NULL인 `LINK` 카드를 한 사용자가 여러 개 가질 수 있으며, 링크 중복은 URL 해시의 고유 키가 막는다.

## 삭제와 정합성

- **글 → 본문:** `article_blocks.article_id`는 `ON DELETE CASCADE`다. 다만 글이나 해당 문단을 참조하는 하이라이트 등이 남아 있으면 별도 FK가 삭제를 막을 수 있다.
- **문단 → 읽기 위치:** 마지막 읽기 위치로 참조되던 문단을 삭제하면 `last_block_id`는 `ON DELETE SET NULL`로 비워진다. 카테고리를 삭제할 때 읽기 상태의 `category_id`도 같은 방식으로 비워진다.
- **본문과 오프셋:** 발행·저장 후 본문을 불변으로 유지하는 것은 선택 위치를 보존하기 위한 정책이다. 하이라이트는 문단 안의 UTF-16 코드 단위 범위 `[start_offset, end_offset)`를 사용한다. 현재 스키마의 개별 FK와 CHECK는 문단이 같은 글에 속하는지, 종료 위치가 본문 길이 안에 있는지, 선택 텍스트가 실제로 일치하는지까지 확인하지 않는다. 쓰기 로직에서 확인할 항목이다.
- **동시 쓰기:** 설계상 동일 사용자·글의 하이라이트 생성은 `user_article_states` 행 잠금으로 직렬화한다. 기존 하이라이트를 수정할 때는 `highlights.version`의 낙관적 락으로 덮어쓰기 충돌을 감지한다. [설계 결정과 진행 상태](DECISIONS_AND_PROGRESS.md)
