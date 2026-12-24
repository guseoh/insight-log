package com.insightlog.global.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/**
 * 엔티티의 생성·수정 시각 자동 기록을 위한 JPA Auditing 활성화 설정 클래스.
 */
@Configuration
@EnableJpaAuditing
public class JpaAuditingConfig {
}
