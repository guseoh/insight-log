package com.insightlog.domain.urlimport.adapter;

import com.insightlog.domain.urlimport.port.DnsResolverPort;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.UnknownHostException;

/**
 * JVM 표준 {@link InetAddress#getAllByName(String)}을 사용하는 {@link DnsResolverPort} 기본 구현체.
 */
@Component
public class SystemDnsResolverAdapter implements DnsResolverPort {

    @Override
    public InetAddress[] resolveAll(String host) throws UnknownHostException {
        return InetAddress.getAllByName(host);
    }
}
