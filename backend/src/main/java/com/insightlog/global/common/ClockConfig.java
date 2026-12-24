package com.insightlog.global.common;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

/**
 * 도메인 및 서비스 계층에 KST({@code Asia/Seoul}) 기준 {@link Clock} 빈을 주입하는 설정 클래스.
 * 시간 의존 로직의 테스트 용이성과 시간대 일관성을 보장한다.
 */
@Configuration
public class ClockConfig {

    @Bean
    public Clock kstClock() {
        return Clock.system(KstTimeConverter.KST);
    }
}
