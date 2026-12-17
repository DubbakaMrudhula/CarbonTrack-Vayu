package com.sustainability.geo.service;

import com.sustainability.config.AppProperties;
import com.sustainability.geo.exception.GeoServiceException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.ClientHttpRequest;
import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;

@Configuration
public class GeoClientConfig {

    @Bean(name = "geoRestClient")
    public RestClient geoRestClient(AppProperties appProperties) {
        AppProperties.Geo geo = appProperties.getGeo();
        int timeoutMs = Math.max(500, geo.getTimeoutMs());
        int maxBytes = Math.max(4096, geo.getMaxResponseBytes());
        return RestClient.builder()
            .requestFactory(buildSafeRequestFactory(timeoutMs, maxBytes))
            .build();
    }

    public static ClientHttpRequestFactory buildSafeRequestFactory(int timeoutMs, int maxResponseBytes) {
        SimpleClientHttpRequestFactory base = new SimpleClientHttpRequestFactory() {
            @Override
            protected void prepareConnection(HttpURLConnection connection, String httpMethod) throws IOException {
                super.prepareConnection(connection, httpMethod);
                connection.setInstanceFollowRedirects(false);
            }
        };
        base.setConnectTimeout(timeoutMs);
        base.setReadTimeout(timeoutMs);

        return (URI uri, HttpMethod httpMethod) -> {
            ClientHttpRequest delegate = base.createRequest(uri, httpMethod);
            return new ClientHttpRequest() {
                @Override
                public ClientHttpResponse execute() throws IOException {
                    ClientHttpResponse raw = delegate.execute();
                    long contentLength = raw.getHeaders().getContentLength();
                    if (contentLength > maxResponseBytes) {
                        raw.close();
                        throw new GeoServiceException(
                            HttpStatus.SERVICE_UNAVAILABLE,
                            "GEO_RESPONSE_TOO_LARGE",
                            "External geographic service response exceeded size limit"
                        );
                    }
                    return new BoundedClientHttpResponse(raw, maxResponseBytes);
                }

                @Override
                public java.io.OutputStream getBody() throws IOException {
                    return delegate.getBody();
                }

                @Override
                public HttpMethod getMethod() {
                    return delegate.getMethod();
                }

                @Override
                public URI getURI() {
                    return delegate.getURI();
                }

                @Override
                public HttpHeaders getHeaders() {
                    return delegate.getHeaders();
                }

                @Override
                public java.util.Map<String, Object> getAttributes() {
                    return delegate.getAttributes();
                }
            };
        };
    }

    private static final class BoundedClientHttpResponse implements ClientHttpResponse {

        private final ClientHttpResponse delegate;
        private final int maxBytes;

        private BoundedClientHttpResponse(ClientHttpResponse delegate, int maxBytes) {
            this.delegate = delegate;
            this.maxBytes = maxBytes;
        }

        @Override
        public HttpStatusCode getStatusCode() throws IOException {
            return delegate.getStatusCode();
        }

        @Override
        public String getStatusText() throws IOException {
            return delegate.getStatusText();
        }

        @Override
        public void close() {
            delegate.close();
        }

        @Override
        public InputStream getBody() throws IOException {
            InputStream body = delegate.getBody();
            return new FilterInputStream(body) {
                private int totalRead = 0;

                @Override
                public int read() throws IOException {
                    int b = super.read();
                    if (b != -1 && ++totalRead > maxBytes) {
                        throw new GeoServiceException(
                            HttpStatus.SERVICE_UNAVAILABLE,
                            "GEO_RESPONSE_TOO_LARGE",
                            "External geographic service response exceeded size limit"
                        );
                    }
                    return b;
                }

                @Override
                public int read(byte[] b, int off, int len) throws IOException {
                    int n = super.read(b, off, len);
                    if (n > 0) {
                        totalRead += n;
                        if (totalRead > maxBytes) {
                            throw new GeoServiceException(
                                HttpStatus.SERVICE_UNAVAILABLE,
                                "GEO_RESPONSE_TOO_LARGE",
                                "External geographic service response exceeded size limit"
                            );
                        }
                    }
                    return n;
                }
            };
        }

        @Override
        public HttpHeaders getHeaders() {
            return delegate.getHeaders();
        }
    }
}
