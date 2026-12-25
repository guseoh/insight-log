package com.insightlog.domain.urlimport.adapter;

import com.insightlog.domain.urlimport.policy.SsrfAddressValidator;
import com.insightlog.domain.urlimport.port.UrlDocumentFetcherPort;
import com.insightlog.global.error.BusinessException;
import com.insightlog.global.error.ErrorCode;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * SSRF 재검사, 최대 5홉 리디렉션, 2MiB 스트림 제한, 10초 총 타임아웃,
 * 그리고 네이버 블로그 {@code mainFrame} iframe 1회 추적을 수행하는 안전한 HTTP 수집 어댑터.
 */
@Component
public class SafeHttpUrlDocumentFetcher implements UrlDocumentFetcherPort {

    static final int MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
    static final int MAX_REDIRECTS = 5;
    static final Duration DEFAULT_TOTAL_TIMEOUT = Duration.ofSeconds(10);

    private static final String USER_AGENT = "InsightLogBot/0.2 (+https://github.com/guseoh/insight-log)";
    private static final Pattern CHARSET_PATTERN = Pattern.compile("charset=([^;\\s\"']+)", Pattern.CASE_INSENSITIVE);
    private static final int READ_BUFFER_SIZE = 8192;

    private final SsrfAddressValidator ssrfAddressValidator;
    private final HttpClient httpClient;
    private final Duration totalTimeout;

    @Autowired
    public SafeHttpUrlDocumentFetcher(SsrfAddressValidator ssrfAddressValidator) {
        this(ssrfAddressValidator, DEFAULT_TOTAL_TIMEOUT);
    }

    SafeHttpUrlDocumentFetcher(SsrfAddressValidator ssrfAddressValidator, Duration totalTimeout) {
        this.ssrfAddressValidator = ssrfAddressValidator;
        this.totalTimeout = totalTimeout;
        this.httpClient = HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NEVER)
                .connectTimeout(Duration.ofSeconds(Math.min(5, Math.max(1, totalTimeout.toSeconds()))))
                .build();
    }

    @Override
    public FetchedDocument fetch(String normalizedUrl) {
        long deadlineNanos = System.nanoTime() + totalTimeout.toNanos();
        FetchedDocument document = fetchWithRedirects(URI.create(normalizedUrl), deadlineNanos);

        Optional<URI> naverIframeUri = findNaverMainFrameUri(document.finalUrl(), document.html());
        if (naverIframeUri.isPresent()) {
            return fetchWithRedirects(naverIframeUri.get(), deadlineNanos);
        }
        return document;
    }

    private FetchedDocument fetchWithRedirects(URI initialUri, long deadlineNanos) {
        URI currentUri = initialUri;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            ssrfAddressValidator.validateForFetch(currentUri);
            Duration remaining = remainingTimeout(deadlineNanos);

            HttpRequest request = HttpRequest.newBuilder(currentUri)
                    .GET()
                    .timeout(remaining)
                    .header("User-Agent", USER_AGENT)
                    .header("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1")
                    .build();

            HttpResponse<InputStream> response = sendRequest(request, currentUri);
            int statusCode = response.statusCode();

            if (isRedirectStatus(statusCode)) {
                closeQuietly(response.body());
                if (hop == MAX_REDIRECTS) {
                    throw new BusinessException(
                            ErrorCode.URL_EXTRACT_FAILED,
                            "리디렉션 횟수가 허용 한도를 초과했습니다."
                    );
                }
                String location = response.headers().firstValue("Location")
                        .orElseThrow(() -> new BusinessException(
                                ErrorCode.URL_EXTRACT_FAILED,
                                "리디렉션 대상 URL이 비어 있습니다."
                        ));
                currentUri = resolveRedirectUri(currentUri, location);
                continue;
            }

            if (statusCode < 200 || statusCode >= 300) {
                closeQuietly(response.body());
                throw new BusinessException(
                        ErrorCode.URL_EXTRACT_FAILED,
                        "외부 문서가 오류 응답(" + statusCode + ")을 반환했습니다."
                );
            }

            byte[] bytes;
            try {
                validateContentType(response);
                validateContentLengthHeader(response);
                bytes = readLimitedBytes(response.body(), deadlineNanos);
            } catch (RuntimeException ex) {
                closeQuietly(response.body());
                throw ex;
            }
            Charset charset = detectCharset(response, bytes);
            return new FetchedDocument(currentUri.toString(), new String(bytes, charset));
        }

        throw new BusinessException(ErrorCode.URL_EXTRACT_FAILED);
    }

    private HttpResponse<InputStream> sendRequest(HttpRequest request, URI uri) {
        try {
            return httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());
        } catch (HttpTimeoutException ex) {
            throw new BusinessException(ErrorCode.URL_FETCH_TIMEOUT);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new BusinessException(ErrorCode.URL_EXTRACT_FAILED, "외부 문서 요청이 중단되었습니다.");
        } catch (IOException ex) {
            throw new BusinessException(
                    ErrorCode.URL_EXTRACT_FAILED,
                    "외부 문서에 연결하지 못했습니다: " + uri.getHost()
            );
        }
    }

    private Duration remainingTimeout(long deadlineNanos) {
        long remainingNanos = deadlineNanos - System.nanoTime();
        if (remainingNanos <= 0L) {
            throw new BusinessException(ErrorCode.URL_FETCH_TIMEOUT);
        }
        return Duration.ofNanos(remainingNanos);
    }

    private boolean isRedirectStatus(int statusCode) {
        return statusCode == 301 || statusCode == 302 || statusCode == 303
                || statusCode == 307 || statusCode == 308;
    }

    private URI resolveRedirectUri(URI baseUri, String location) {
        try {
            URI resolved = baseUri.resolve(location.trim());
            String scheme = resolved.getScheme() == null ? "" : resolved.getScheme().toLowerCase(Locale.ROOT);
            if (!"http".equals(scheme) && !"https".equals(scheme)) {
                throw new BusinessException(ErrorCode.URL_NOT_ALLOWED_SSRF, "허용되지 않은 리디렉션 스킴입니다.");
            }
            return resolved;
        } catch (IllegalArgumentException ex) {
            throw new BusinessException(ErrorCode.URL_EXTRACT_FAILED, "잘못된 리디렉션 주소입니다.");
        }
    }

    private void validateContentType(HttpResponse<?> response) {
        Optional<String> contentTypeOpt = response.headers().firstValue("Content-Type");
        if (contentTypeOpt.isEmpty()) {
            return;
        }
        String lower = contentTypeOpt.get().toLowerCase(Locale.ROOT);
        if (!lower.contains("text/html") && !lower.contains("application/xhtml+xml")) {
            throw new BusinessException(
                    ErrorCode.URL_EXTRACT_FAILED,
                    "HTML 문서만 본문 추출을 지원합니다."
            );
        }
    }

    private void validateContentLengthHeader(HttpResponse<?> response) {
        response.headers().firstValueAsLong("Content-Length").ifPresent(length -> {
            if (length > MAX_RESPONSE_BYTES) {
                throw new BusinessException(ErrorCode.URL_FETCH_TOO_LARGE);
            }
        });
    }

    private byte[] readLimitedBytes(InputStream inputStream, long deadlineNanos) {
        try (InputStream in = inputStream; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[READ_BUFFER_SIZE];
            int total = 0;
            int read;
            while ((read = in.read(buffer)) != -1) {
                if (System.nanoTime() > deadlineNanos) {
                    throw new BusinessException(ErrorCode.URL_FETCH_TIMEOUT);
                }
                total += read;
                if (total > MAX_RESPONSE_BYTES) {
                    throw new BusinessException(ErrorCode.URL_FETCH_TOO_LARGE);
                }
                out.write(buffer, 0, read);
            }
            return out.toByteArray();
        } catch (IOException ex) {
            throw new BusinessException(ErrorCode.URL_EXTRACT_FAILED, "응답 본문을 읽지 못했습니다.");
        }
    }

    private Charset detectCharset(HttpResponse<?> response, byte[] bytes) {
        String headerType = response.headers().firstValue("Content-Type").orElse("");
        Matcher headerMatcher = CHARSET_PATTERN.matcher(headerType);
        if (headerMatcher.find()) {
            try {
                return Charset.forName(headerMatcher.group(1).trim());
            } catch (Exception ignored) {
                // 잘못된 charset 선언 시 UTF-8로 폴백한다.
            }
        }
        String preview = new String(bytes, 0, Math.min(bytes.length, 4096), StandardCharsets.ISO_8859_1);
        Matcher metaMatcher = CHARSET_PATTERN.matcher(preview);
        if (metaMatcher.find()) {
            try {
                return Charset.forName(metaMatcher.group(1).trim());
            } catch (Exception ignored) {
                // 잘못된 meta charset 선언 시 UTF-8로 폴백한다.
            }
        }
        return StandardCharsets.UTF_8;
    }

    private Optional<URI> findNaverMainFrameUri(String finalUrl, String html) {
        URI baseUri = URI.create(finalUrl);
        String host = baseUri.getHost() == null ? "" : baseUri.getHost().toLowerCase(Locale.ROOT);
        Document doc = Jsoup.parse(html, finalUrl);
        Element frame = doc.selectFirst("iframe#mainFrame[src], frame#mainFrame[src]");
        if (frame == null) {
            return Optional.empty();
        }
        String src = frame.attr("src").trim();
        if (src.isEmpty()) {
            return Optional.empty();
        }
        boolean isNaverBlogHost = "blog.naver.com".equals(host) || host.endsWith(".blog.naver.com");
        boolean isNaverPostView = src.contains("PostView.naver") || src.contains("PostView.nhn");
        if (!isNaverBlogHost && !isNaverPostView) {
            return Optional.empty();
        }
        try {
            return Optional.of(baseUri.resolve(src));
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    private void closeQuietly(InputStream stream) {
        if (stream == null) {
            return;
        }
        try {
            stream.close();
        } catch (IOException ignored) {
            // 리디렉션/오류 응답 스트림 정리 실패는 무시한다.
        }
    }
}
