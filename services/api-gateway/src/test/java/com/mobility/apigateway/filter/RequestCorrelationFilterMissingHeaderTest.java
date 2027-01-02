package com.mobility.apigateway.filter;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;

import reactor.core.publisher.Mono;
import reactor.test.StepVerifier;

class RequestCorrelationFilterMissingHeaderTest {

    @Test
    void shouldGenerateCorrelationIdWhenHeaderIsMissing() {
        RequestCorrelationFilter filter = new RequestCorrelationFilter();

        var exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/users/me").build());

        GatewayFilterChain chain = updated -> {
            String id = updated.getRequest()
                    .getHeaders()
                    .getFirst(RequestCorrelationFilter.HEADER_NAME);

            assertNotNull(id);
            assertTrue(id.matches("[0-9a-fA-F-]{36}"));
            return Mono.empty();
        };

        StepVerifier.create(filter.filter(exchange, chain)).verifyComplete();

        String responseId = exchange.getResponse()
                .getHeaders()
                .getFirst(RequestCorrelationFilter.HEADER_NAME);

        assertNotNull(responseId);
        assertTrue(responseId.matches("[0-9a-fA-F-]{36}"));
    }
}
