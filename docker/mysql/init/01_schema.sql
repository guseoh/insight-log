SET NAMES utf8mb4;
SET TIME_ZONE = '+09:00';

-- 1. 사용자 (MVP는 user_id = 1 고정, 추후 멀티유저 확장용 경계 유지)
CREATE TABLE users (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    nickname      VARCHAR(50)  NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'USER',
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT chk_users_role CHECK (role IN ('USER', 'ADMIN'))
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 2. 사용자 커스텀 교양 카테고리 (후속 단계 활용)
CREATE TABLE categories (
    id         BIGINT      NOT NULL AUTO_INCREMENT,
    user_id    BIGINT      NOT NULL,
    name       VARCHAR(50) NOT NULL,
    color_hex  VARCHAR(7)  NOT NULL,
    sort_order INT         NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_categories PRIMARY KEY (id),
    CONSTRAINT fk_categories_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT uk_categories_user_name UNIQUE (user_id, name),
    INDEX idx_categories_user_sort (user_id, sort_order)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 3. 인사이트 아티클 메타데이터 (v0.2.1: related_resources_json 추가)
CREATE TABLE articles (
    id                      BIGINT       NOT NULL AUTO_INCREMENT,
    title                   VARCHAR(200) NOT NULL,
    subtitle                VARCHAR(300) NULL,
    default_category_name   VARCHAR(50)  NOT NULL,
    source_type             VARCHAR(20)  NOT NULL DEFAULT 'CURATED',
    status                  VARCHAR(20)  NOT NULL DEFAULT 'DRAFT',
    publish_date            DATE         NULL,
    estimated_read_minutes  INT          NOT NULL DEFAULT 5,
    key_takeaways_json      JSON         NOT NULL,
    reflection_prompts_json JSON         NOT NULL,
    related_resources_json  JSON         NOT NULL,
    created_at              DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at              DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_articles PRIMARY KEY (id),
    CONSTRAINT uk_articles_publish_date_category UNIQUE (publish_date, default_category_name),
    CONSTRAINT chk_articles_source_type CHECK (source_type IN ('CURATED', 'USER_CUSTOM')),
    CONSTRAINT chk_articles_status CHECK (status IN ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED')),
    CONSTRAINT chk_articles_read_minutes CHECK (estimated_read_minutes > 0),
    INDEX idx_articles_status_publish_date (status, publish_date DESC)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 4. 아티클 본문 문단 블록 (발행·저장 후 본문 불변, UTF-16 오프셋 기준)
CREATE TABLE article_blocks (
    id           BIGINT      NOT NULL AUTO_INCREMENT,
    article_id   BIGINT      NOT NULL,
    block_order  INT         NOT NULL,
    block_type   VARCHAR(20) NOT NULL DEFAULT 'PARAGRAPH',
    content_text TEXT        NOT NULL,
    created_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_article_blocks PRIMARY KEY (id),
    CONSTRAINT fk_article_blocks_article FOREIGN KEY (article_id) REFERENCES articles (id) ON DELETE CASCADE,
    CONSTRAINT uk_article_blocks_order UNIQUE (article_id, block_order),
    CONSTRAINT chk_article_blocks_type CHECK (block_type IN ('HEADING', 'PARAGRAPH', 'QUOTE', 'IMAGE')),
    CONSTRAINT chk_article_blocks_order CHECK (block_order >= 0)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 5. 개인 서재 항목 (v0.2.1 신설: 시드 글, 본문 추출 URL, 링크 전용 항목 통합)
CREATE TABLE library_entries (
    id                  BIGINT        NOT NULL AUTO_INCREMENT,
    user_id             BIGINT        NOT NULL,
    article_id          BIGINT        NULL,
    entry_kind          VARCHAR(20)   NOT NULL,
    source_url          VARCHAR(2048) NULL,
    normalized_url      VARCHAR(2048) NULL,
    url_key_hash        VARCHAR(64)   NULL,
    title               VARCHAR(200)  NOT NULL,
    source_author       VARCHAR(100)  NULL,
    source_published_at VARCHAR(50)   NULL,
    last_activity_at    DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    created_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at          DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_library_entries PRIMARY KEY (id),
    CONSTRAINT fk_library_entries_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_library_entries_article FOREIGN KEY (article_id) REFERENCES articles (id),
    CONSTRAINT uk_library_entries_user_url_hash UNIQUE (user_id, url_key_hash),
    CONSTRAINT uk_library_entries_user_article UNIQUE (user_id, article_id),
    CONSTRAINT chk_library_entries_kind CHECK (entry_kind IN ('READER', 'LINK')),
    CONSTRAINT chk_library_entries_consistency CHECK (
        (entry_kind = 'READER' AND article_id IS NOT NULL)
        OR (entry_kind = 'LINK' AND article_id IS NULL AND source_url IS NOT NULL AND url_key_hash IS NOT NULL)
    ),
    INDEX idx_library_entries_user_activity (user_id, last_activity_at DESC, id DESC),
    INDEX idx_library_entries_user_kind_activity (user_id, entry_kind, last_activity_at DESC, id DESC)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 6. 사용자별 아티클 학습 상태 및 마지막 읽기 위치 (v0.2.1: last_block_id 추가, 동시 쓰기 락 단위)
CREATE TABLE user_article_states (
    id             BIGINT      NOT NULL AUTO_INCREMENT,
    user_id        BIGINT      NOT NULL,
    article_id     BIGINT      NOT NULL,
    category_id    BIGINT      NULL,
    last_block_id  BIGINT      NULL,
    reading_status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    last_read_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    completed_at   DATETIME(6) NULL,
    created_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_user_article_states PRIMARY KEY (id),
    CONSTRAINT fk_uas_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_uas_article FOREIGN KEY (article_id) REFERENCES articles (id),
    CONSTRAINT fk_uas_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL,
    CONSTRAINT fk_uas_last_block FOREIGN KEY (last_block_id) REFERENCES article_blocks (id) ON DELETE SET NULL,
    CONSTRAINT uk_uas_user_article UNIQUE (user_id, article_id),
    CONSTRAINT chk_uas_reading_status CHECK (reading_status IN ('IN_PROGRESS', 'COMPLETED')),
    INDEX idx_uas_user_status_last_read (user_id, reading_status, last_read_at DESC),
    INDEX idx_uas_user_category_status (user_id, category_id, reading_status)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 7. 문단 UTF-16 오프셋 기반 하이라이트 및 주석 (v0.2.1: client_key, version, 최근 조회 인덱스 추가)
CREATE TABLE highlights (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    user_id       BIGINT      NOT NULL,
    article_id    BIGINT      NOT NULL,
    block_id      BIGINT      NOT NULL,
    client_key    VARCHAR(64) NOT NULL,
    start_offset  INT         NOT NULL,
    end_offset    INT         NOT NULL,
    selected_text TEXT        NOT NULL,
    color_code    VARCHAR(20) NOT NULL DEFAULT 'YELLOW',
    inline_memo   TEXT        NULL,
    version       BIGINT      NOT NULL DEFAULT 1,
    created_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_highlights PRIMARY KEY (id),
    CONSTRAINT fk_highlights_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_highlights_article FOREIGN KEY (article_id) REFERENCES articles (id),
    CONSTRAINT fk_highlights_block FOREIGN KEY (block_id) REFERENCES article_blocks (id),
    CONSTRAINT uk_highlights_user_client_key UNIQUE (user_id, client_key),
    CONSTRAINT chk_highlights_offset CHECK (start_offset >= 0 AND end_offset > start_offset),
    CONSTRAINT chk_highlights_color CHECK (color_code IN ('YELLOW', 'GREEN', 'BLUE', 'PINK')),
    CONSTRAINT chk_highlights_version CHECK (version >= 1),
    INDEX idx_highlights_user_article_block_offset (user_id, article_id, block_id, start_offset, end_offset),
    INDEX idx_highlights_user_created (user_id, created_at DESC, id DESC)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 8. 통합 노트 (후속 단계 활용: 아티클 요약 + 사용자 직접 메모)
CREATE TABLE notes (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    user_id       BIGINT       NOT NULL,
    article_id    BIGINT       NULL,
    category_id   BIGINT       NULL,
    note_type     VARCHAR(20)  NOT NULL,
    title         VARCHAR(200) NOT NULL,
    content_md    TEXT         NOT NULL,
    recorded_date DATE         NOT NULL,
    version       BIGINT       NOT NULL DEFAULT 1,
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_notes PRIMARY KEY (id),
    CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_notes_article FOREIGN KEY (article_id) REFERENCES articles (id),
    CONSTRAINT fk_notes_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL,
    CONSTRAINT uk_notes_user_article UNIQUE (user_id, article_id),
    CONSTRAINT chk_notes_type CHECK (note_type IN ('ARTICLE_SUMMARY', 'DIRECT_MEMO')),
    CONSTRAINT chk_notes_type_article CHECK (
        (note_type = 'ARTICLE_SUMMARY' AND article_id IS NOT NULL)
        OR (note_type = 'DIRECT_MEMO' AND article_id IS NULL)
    ),
    CONSTRAINT chk_notes_version CHECK (version >= 1),
    INDEX idx_notes_user_category_updated (user_id, category_id, updated_at DESC),
    INDEX idx_notes_user_type_updated (user_id, note_type, updated_at DESC)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;

-- 9. 캘린더용 날짜별 학습 활동 로그 (후속 단계 활용)
CREATE TABLE learning_activity_logs (
    id            BIGINT      NOT NULL AUTO_INCREMENT,
    user_id       BIGINT      NOT NULL,
    activity_date DATE        NOT NULL,
    activity_type VARCHAR(30) NOT NULL,
    target_type   VARCHAR(20) NOT NULL,
    target_id     BIGINT      NOT NULL,
    category_id   BIGINT      NULL,
    created_at    DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT pk_learning_activity_logs PRIMARY KEY (id),
    CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_logs_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL,
    CONSTRAINT chk_logs_activity_type CHECK (
        activity_type IN ('HIGHLIGHT_CREATED', 'ARTICLE_SUMMARY_SAVED', 'ARTICLE_COMPLETED', 'DIRECT_MEMO_SAVED')
    ),
    CONSTRAINT chk_logs_target_type CHECK (target_type IN ('ARTICLE', 'DIRECT_MEMO')),
    INDEX idx_logs_user_date_category (user_id, activity_date, category_id)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;
