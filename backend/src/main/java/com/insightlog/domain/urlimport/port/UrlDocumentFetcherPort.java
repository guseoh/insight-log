package com.insightlog.domain.urlimport.port;

/**
 * 공개 HTTP(S) URL에서 HTML 문서를 안전하게 수집하는 외부 I/O 포트 인터페이스.
 */
public interface UrlDocumentFetcherPort {

    /**
     * 지정 URL에서 리디렉션·SSRF·용량(2MiB)·타임아웃(10초) 제한 하에 HTML 문서를 가져온다.
     *
     * @param normalizedUrl 정규화된 대상 URL
     * @return 최종 URL과 HTML 본문
     */
    FetchedDocument fetch(String normalizedUrl);

    /**
     * 수집된 HTML 문서 값 객체.
     */
    record FetchedDocument(
            String finalUrl,
            String html
    ) {
    }
}
