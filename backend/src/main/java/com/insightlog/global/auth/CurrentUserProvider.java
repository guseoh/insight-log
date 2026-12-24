package com.insightlog.global.auth;

/**
 * 요청을 수행하는 현재 사용자의 식별자를 제공하는 포트 인터페이스.
 * 인증 없는 로컬 MVP와 추후 멀티유저 인증 환경 사이의 확장 경계 역할을 한다.
 */
public interface CurrentUserProvider {

    /**
     * 현재 요청 컨텍스트의 사용자 ID를 반환한다.
     *
     * @return 현재 사용자 ID
     */
    Long getCurrentUserId();
}
