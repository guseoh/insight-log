package com.insightlog.domain.urlimport.adapter;

import com.insightlog.domain.urlimport.policy.SsrfAddressValidator;
import com.insightlog.domain.urlimport.port.UrlDocumentFetcherPort.FetchedDocument;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;

/**
 * {@link SafeHttpUrlDocumentFetcher}의 리디렉션 SSRF 재검사, 2MiB 스트림 제한, 타임아웃,
 * 네이버 블로그 iframe 1회 추적을 로컬 {@link HttpServer}로 검증하는 테스트.
 */
class SafeHttpUrlDocumentFetcherTest {

    private HttpServer server;
    private String baseUrl;
    private SsrfAddressValidator validator;
    private AtomicInteger validateCalls;

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        int port = server.getAddress().getPort();
        baseUrl = "http://127.0.0.1:" + port;
        server.start();

        validateCalls = new AtomicInteger();
        validator = mock(SsrfAddressValidator.class);
        doAnswer(invocation -> {
            URI uri = invocation.getArgument(0);
            validateCalls.incrementAndGet();
            if ("169.254.169.254".equals(uri.getHost())) {
                throw new BusinessException(ErrorCode.URL_NOT_ALLOWED_SSRF);
            }
            return null;
        }).when(validator).validateForFetch(any(URI.class));
    }

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void followsSafeRedirectAndRevalidatesSsrfOnEachHop() {
        server.createContext("/start", exchange -> {
            exchange.getResponseHeaders().add("Location", "/final");
            exchange.sendResponseHeaders(302, -1);
            exchange.close();
        });
        server.createContext("/final", exchange -> writeHtml(exchange, "<html><body><p>도착 본문입니다.</p></body></html>"));

        SafeHttpUrlDocumentFetcher fetcher = new SafeHttpUrlDocumentFetcher(validator, Duration.ofSeconds(5));
        FetchedDocument doc = fetcher.fetch(baseUrl + "/start");

        assertThat(doc.finalUrl()).isEqualTo(baseUrl + "/final");
        assertThat(doc.html()).contains("도착 본문입니다.");
        assertThat(validateCalls.get()).isEqualTo(2);
    }

    @Test
    void blocksRedirectToMetadataIp() {
        server.createContext("/ssrf", exchange -> {
            exchange.getResponseHeaders().add("Location", "http://169.254.169.254/latest/meta-data/");
            exchange.sendResponseHeaders(302, -1);
            exchange.close();
        });

        SafeHttpUrlDocumentFetcher fetcher = new SafeHttpUrlDocumentFetcher(validator, Duration.ofSeconds(5));
        assertThatThrownBy(() -> fetcher.fetch(baseUrl + "/ssrf"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.URL_NOT_ALLOWED_SSRF);
    }

    @Test
    void rejectsOversizedResponseOverTwoMiB() {
        byte[] oversized = "a".repeat(SafeHttpUrlDocumentFetcher.MAX_RESPONSE_BYTES + 1024)
                .getBytes(StandardCharsets.UTF_8);
        server.createContext("/large", exchange -> {
            exchange.getResponseHeaders().add("Content-Type", "text/html; charset=UTF-8");
            exchange.sendResponseHeaders(200, oversized.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(oversized);
            }
        });

        SafeHttpUrlDocumentFetcher fetcher = new SafeHttpUrlDocumentFetcher(validator, Duration.ofSeconds(5));
        assertThatThrownBy(() -> fetcher.fetch(baseUrl + "/large"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.URL_FETCH_TOO_LARGE);
    }

    @Test
    void timesOutSlowResponses() {
        server.createContext("/slow", exchange -> {
            try {
                Thread.sleep(2000L);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
            writeHtml(exchange, "<html><body>slow</body></html>");
        });

        SafeHttpUrlDocumentFetcher fetcher = new SafeHttpUrlDocumentFetcher(validator, Duration.ofMillis(400));
        assertThatThrownBy(() -> fetcher.fetch(baseUrl + "/slow"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.URL_FETCH_TIMEOUT);
    }

    @Test
    void followsNaverMainFrameIframeOnceOnly() {
        server.createContext("/naver", exchange -> writeHtml(
                exchange,
                "<html><body><iframe id=\"mainFrame\" src=\"/PostView.naver?logNo=1\"></iframe></body></html>"
        ));
        server.createContext("/PostView.naver", exchange -> writeHtml(
                exchange,
                "<html><body><div class=\"se-main-container\"><p>실제 네이버 본문</p>"
                        + "<iframe id=\"mainFrame\" src=\"/PostView.naver?logNo=2\"></iframe></div></body></html>"
        ));

        SafeHttpUrlDocumentFetcher fetcher = new SafeHttpUrlDocumentFetcher(validator, Duration.ofSeconds(5));
        FetchedDocument doc = fetcher.fetch(baseUrl + "/naver");

        assertThat(doc.finalUrl()).isEqualTo(baseUrl + "/PostView.naver?logNo=1");
        assertThat(doc.html()).contains("실제 네이버 본문");
        assertThat(validateCalls.get()).isEqualTo(2);
    }

    private void writeHtml(com.sun.net.httpserver.HttpExchange exchange, String html) throws IOException {
        byte[] bytes = html.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "text/html; charset=UTF-8");
        exchange.sendResponseHeaders(200, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}
