package com.insightlog.global.auth;

import org.springframework.stereotype.Component;

/**
 * 현재 사용자 ID를 항상 1L로 돌려주는 개발용 구현체
 */
@Component
public class LocalCurrentUserProvider implements CurrentUseProvider {

    private static final Long LOCAL_USER_ID = 1L;

    @Override
    public Long getCurrentUserId() {
        return LOCAL_USER_ID;
    }
}

/*
    private: 이 클래스 안에서만 접근할 수 있다.
    static: 객체마다 따로 두지 않고 클래스 하나만 둔다.
    final: 한 번 정한 참조를 다시 대입할 수 없다.

 */