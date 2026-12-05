# InsightLog — 아키텍처 결정사항 및 프로젝트 진행 현황

- **저장소:** https://github.com/guseoh/insight-log
- **최종 업데이트:** 2026-12-05
- **프로젝트 성격:** 개인 데일리 교양 인사이트 학습 & 지식 아카이브 (로컬 웹 우선, 추후 배포 확장 가능 구조)

---

## 1. 제품 방향성 및 핵심 가치 루프

단순 메모장(입력 주제 부재)과 일반 아티클 서비스(읽고 휘발됨)의 한계를 해결하기 위해, **긴 호흡의 교양 인사이트 글을 읽고 하이라이팅·요약하며 직접 작성한 메모까지 날짜(캘린더)와 주제(커스텀 카테고리) 두 축으로 축적하는 개인 교양 서재**를 목표로 한다.

1. **Read & Highlight (Input):** 경제·인문학·철학을 비롯한 확장 가능한 교양 분야의 긴 아티클을 읽으며 핵심 문장을 문단 오프셋 기준으로 하이라이팅한다.
2. **Synthesize (Output):** 추출된 하이라이트와 사유 질문(Reflection Prompts)을 바탕으로 마크다운 요약을 작성하고, 별도로 학습한 내용도 직접 메모로 남긴다.
3. **Archive & Revisit (Retention):** 실질 학습 활동은 캘린더에 날짜별로 자동 집계되며, 커스텀 카테고리 서재에서 아티클 요약과 직접 메모를 통합 탐색·검색한다.

---

## 2. 주요 아키텍처 결정사항 (ADR 요약)

| 결정 영역 | 채택안 | 채택 이유 및 트레이드오프 |
| :--- | :--- | :--- |
| **플랫폼 & 배포** | **Web 구축, 초기 배포 보류 (Localhost 우선)** | 책상 앞 긴 글 하이라이팅·마크다운 타이핑에 최적. 초기 인증·호스팅 부담을 제거하되 추후 멀티 기기 동기화·외부 공개 시 구조 재작성 없이 배포 가능 |
| **인증 & 멀티유저** | **MVP 인증 제외 (user_id = 1 고정) + CurrentUserProvider 추상화** | Spring Security·JWT를 초기 범위에서 빼고 본질 기능에 집중. 단, DB user_id 컬럼과 추상화 계층을 유지해 추후 배포 시 구현체만 교체 |
| **기술 스택** | **Spring Boot 3.x (Java 21, JPA, QueryDSL) + MySQL 8.0 + Next.js (App Router, TS, Tailwind)** | 백엔드 설계, 복합 인덱스, QueryDSL 동적 쿼리 및 실행 계획 학습 목적과 추후 정식 배포 확장성을 동시에 충족 |
| **DB 스키마 관리** | **Flyway 미사용 → Docker initdb.d (01_schema.sql, 02_seed.sql) + JPA ddl-auto: validate** | 1인 로컬 초기 개발 시 Flyway 체크섬·버전 마찰 제거. MySQL DDL로 인덱스·제약을 직접 제어하고 validate로 엔티티 정합성 검증 |
| **개발 협업 방식** | **초기 스캐폴딩·Step 1 SQL은 에이전트, Step 2 핵심 로직·쿼리는 직접 구현** | 반복 보일러플레이트는 자동화하고, JPA 매핑·트랜잭션·쿼리 최적화·하이라이트 알고리즘은 직접 작성하며 학습 극대화 |
| **저장소 구조** | **단일 모노레포 (docker/, backend/, frontend/)** | 루트 1곳에만 .git을 유지해 인프라·백엔드·프론트엔드 변경 이력을 통합 관리 |

---

## 3. MVP 범위 및 화면 구성

### 3.1 핵심 화면 (5개)
- **홈 (/):** 오늘 발행된 데일리 아티클(없으면 최신 발행 글 폴백), 읽던 글(IN_PROGRESS) 이어보기
- **아티클 리더 & 요약 (/articles/[articleId]):** 좌측 본문(문단 드래그 하이라이팅) + 우측 하이라이트 수집함 및 마크다운 요약 에디터(인용 삽입, 사유 질문, 완독 토글, 카테고리 변경)
- **학습 캘린더 (/calendar):** 좌측 월간 그리드(카테고리 컬러 도트) + 우측 선택 일자 학습 상세 타임라인(아티클 단위 그룹핑 + 직접 메모)
- **카테고리 서재 (/library):** 좌측 커스텀 카테고리 CRUD + 우측 통합 목록(전체 / 아티클 / 직접 메모), 상태 필터, 키워드 검색
- **직접 메모 에디터 (/memos/new, /memos/[memoId]):** 아티클과 무관한 자유 교양 메모 작성·수정·삭제 및 날짜 지정

### 3.2 명시적 제외 범위 (MVP Out-of-Scope)
- 회원가입·로그인·JWT·Spring Security, OAuth 소셜 로그인, 커뮤니티 공개·댓글 기능
- Flyway 마이그레이션, 외부 URL 웹 클리퍼, PDF/EPUB 업로드, AI 실시간 초안 자동 생성 배치
- 계층형 중첩 폴더, 양방향 백링크 그래프, Elasticsearch, 연간 잔디(Heatmap)·연속 학습일(Streak) 게이미피케이션

---

## 4. 핵심 도메인 불변 조건 및 DB 설계 요약

### 4.1 도메인 불변 규칙 6가지
1. **발행 아티클 본문 불변성:** 본문은 순서가 있는 article_blocks 배열로 저장하며, PUBLISHED 이후 content_text 수정을 금지해 기존 하이라이트 오프셋 깨짐을 원천 차단한다.
2. **문단 오프셋 하이라이트 & 겹침 차단:** (block_id, start_offset, end_offset) 기준(0-based, 반열린구간)으로 저장한다. 문단 간 드래그는 프론트엔드에서 문단별로 분할 배치 전송하며, 동일 문단 내 구간 겹침은 백엔드에서 409 Conflict로 거부한다.
3. **캘린더 실질 학습 집계 & 다중 일자 보존:** 아티클 단순 열람은 기록하지 않으며, 4종 이벤트(HIGHLIGHT_CREATED, ARTICLE_SUMMARY_SAVED, ARTICLE_COMPLETED, DIRECT_MEMO_SAVED)만 learning_activity_logs에 적재한다. 여러 날에 걸친 학습은 각 날짜에 모두 보존하고, 일별 상세 패널에서는 동일 일자·동일 아티클 이벤트를 1개 카드로 그룹핑한다.
4. **통합 노트 모델 (notes):** ARTICLE_SUMMARY(article_id 필수, (user_id, article_id) UNIQUE)와 DIRECT_MEMO(article_id IS NULL, MySQL UNIQUE의 NULL 중복 허용 특성으로 다중 생성 가능)를 단일 테이블 + CHECK 제약으로 통합 관리한다.
5. **카테고리 안전 삭제:** 카테고리 삭제 시 소속 기록을 연쇄 삭제하지 않고 ON DELETE SET NULL로 미분류(category_id = NULL)로 이관한다.
6. **시간 기준 및 JPA 호환:** 날짜(DATE) 기준은 KST(+09:00)로 고정하며, Hibernate 6 ddl-auto: validate 호환을 위해 DATETIME(6), VARCHAR + CHECK(네이티브 ENUM 미사용), VARCHAR(7)을 사용한다.

### 4.2 구축 완료 테이블 (8개)
- users, categories, articles, article_blocks, user_article_states, highlights, notes, learning_activity_logs
- **주요 인덱스 전략:**
  - article_blocks: UNIQUE(article_id, block_order)로 문단 정렬 Filesort 제거
  - highlights: (user_id, article_id, block_id, start_offset, end_offset)로 리더 복원 및 겹침 판정 커버링 인덱스 활용
  - user_article_states: (user_id, reading_status, last_read_at DESC)로 홈 이어보기 상위 조회 최적화
  - learning_activity_logs: (user_id, activity_date, category_id)로 월간 캘린더 범위 집계 최적화

---

## 5. 모노레포 구조 및 Git 규칙

    insight-log/
    ├── .gitignore
    ├── README.md
    ├── docker-compose.yml
    ├── docs/
    │   └── DECISIONS_AND_PROGRESS.md
    ├── docker/
    │   └── mysql/
    │       └── init/
    │           ├── 01_schema.sql
    │           └── 02_seed.sql
    ├── backend/          # Java 21, Spring Boot 3.x, JPA, QueryDSL, p6spy
    └── frontend/         # Next.js App Router, TypeScript, Tailwind CSS

- **커밋 컨벤션:** type(scope): 한글 요약
  - type: feat, fix, refactor, test, chore, docs, style
  - scope: infra, backend, frontend, root
- **DB 초기화 명령어 (스키마 수정 시):** docker compose down -v && docker compose up -d

---

## 6. 단계별 진행 현황 (Roadmap)

| 단계 | 작업 범위 | 상태 | 비고 |
| :--- | :--- | :--- | :--- |
| **Step 0. 기획 & 설계** | 제품 방향성, 화면·유스케이스, 로컬 웹 전략, PRD, DB 모델링 확정 | **완료** | 본 문서에 반영 |
| **Step 1. 기반 & DB 구축** | 모노레포 Git 세팅, Docker MySQL 8.0, Spring Boot/Next.js 스캐폴딩, 01_schema.sql·02_seed.sql 적재 | **진행 완료/검증 단계** | 에이전트 스캐폴딩 및 시드 5편 적용 |
| **Step 2. 도메인 뼈대 & 홈** | 도메인형 패키지 구조, CurrentUserProvider, JPA 엔티티 8개(validate 통과), 오늘의 아티클 조회 API & 홈 화면 | **예정 (다음 단계)** | 직접 구현 시작 지점 |
| **Step 3. 리더 & 하이라이트** | 문단 렌더러, 드래그 플로팅 툴바, Batch CRUD, 겹침 409 검증, 재진입 오프셋 복원 | **예정** | 커버링 인덱스·Selection 알고리즘 |
| **Step 4. 통합 노트 & 로그** | 아티클 요약 Upsert(인용 삽입), 완독 토글, 직접 메모 CRUD, learning_activity_logs 자동 적재 | **예정** | 동일 트랜잭션 동기화 |
| **Step 5. 캘린더 & 서재** | 월간 집계·일별 그룹핑, 카테고리 CRUD(안전 삭제), QueryDSL 통합 필터·검색 | **예정** | EXPLAIN 실행 계획 검증 |
| **Step 6. 등록 & 내보내기** | 아티클 붙여넣기 등록(문단 자동 분할), 본문 불변 검증, 요약·하이라이트 .md 내보내기 | **예정** | E2E 흐름 마감 |
