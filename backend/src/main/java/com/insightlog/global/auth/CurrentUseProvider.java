package com.insightlog.global.auth;

/**
 * 인증 없는 MVP와 추후 배포 사이의 이음새
 */
public interface CurrentUseProvider {
    Long getCurrentUserId();
}
