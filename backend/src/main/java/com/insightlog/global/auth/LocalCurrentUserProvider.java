package com.insightlog.global.auth;

import org.springframework.stereotype.Component;

/**
 * 로컬 단일 사용자 MVP 환경에서 고정된 사용자 ID({@code 1L})를 반환하는 {@link CurrentUserProvider} 구현체.
 */
@Component
public class LocalCurrentUserProvider implements CurrentUserProvider {

    private static final Long LOCAL_USER_ID = 1L;

    @Override
    public Long getCurrentUserId() {
        return LOCAL_USER_ID;
    }
}
