package com.insightlog.global.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * 로컬 프론트엔드({@code http://localhost:3000})와의 REST API 통신을 위한 CORS 설정 클래스.
 * 낙관적 락 헤더({@code If-Match}, {@code ETag})와 쓰기 메서드를 허용·노출한다.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:3000")
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("Content-Type", "If-Match", "Accept")
                .exposedHeaders("ETag");
    }
}
