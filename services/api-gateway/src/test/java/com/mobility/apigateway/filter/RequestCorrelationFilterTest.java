package com.mobility.apigateway.filter;

import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;

import reactor.core.publisher.Mono;
import reactor.test.StepVerifier;

import static org.junit.jupiter.api.Assertions.*;

class RequestCorrelationFilterTest {

    private final RequestCorrelationFilter filter = new RequestCorrelationFilter();

    @Test
    void preservesValidCorrelationIdAndEchoesIt() {
        var exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/users/me")
                        .header("X-Correlation-Id", "client_trace-123").build());
        GatewayFilterChain chain = updated -> {
            assertEquals("client_trace-123",
                    updated.getRequest().getHeaders().getFirst("X-Correlation-Id"));
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain)).verifyComplete();
        assertEquals("client_trace-123",
                exchange.getResponse().getHeaders().getFirst("X-Correlation-Id"));
    }

    @Test
    void replacesInvalidCorrelationId() {
        var exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/users/me")
                        .header("X-Correlation-Id", "bad value/with spaces").build());
        GatewayFilterChain chain = updated -> {
            String id = updated.getRequest().getHeaders().getFirst("X-Correlation-Id");
            assertNotNull(id);
            assertTrue(id.matches("[0-9a-fA-F-]{36}"));
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain)).verifyComplete();
        assertNotNull(exchange.getResponse().getHeaders().getFirst("X-Correlation-Id"));
    }
}
