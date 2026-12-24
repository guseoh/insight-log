package com.insightlog.domain.urlimport.port;

import java.net.InetAddress;
import java.net.UnknownHostException;

/**
 * 호스트명을 IP 주소 목록으로 해석하는 DNS 해석 포트 인터페이스.
 * SSRF 방어 검증기의 테스트 용이성과 네트워크 경계 분리를 위해 추상화한다.
 */
public interface DnsResolverPort {

    /**
     * 지정 호스트명에 매핑된 모든 IP 주소를 해석해 반환한다.
     *
     * @param host 해석할 호스트명
     * @return 해석된 {@link InetAddress} 배열
     * @throws UnknownHostException DNS 해석에 실패한 경우
     */
    InetAddress[] resolveAll(String host) throws UnknownHostException;
}
