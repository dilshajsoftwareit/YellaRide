package com.mobility.apigateway.config;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsConfigurationSource;

class GatewayConfigurationTest {

    private final GatewayConfiguration configuration = new GatewayConfiguration();

    @Test
    void shouldUseDefaultOriginsWhenPropertyIsMissing() {
        CorsConfigurationSource source =
                configuration.corsConfigurationSource(new MockEnvironment());

        CorsConfiguration cors = source.getCorsConfiguration(
                MockServerWebExchange.from(
                        MockServerHttpRequest.get("/api/v1/users").build()));

        assertNotNull(cors);
        assertEquals(
                List.of("http://localhost:3000", "http://localhost:5173"),
                cors.getAllowedOrigins());
    }

    @Test
    void shouldTrimOriginsAndIgnoreBlankEntries() {
        MockEnvironment environment = new MockEnvironment();
        environment.setProperty(
                "YELLARIDE_CORS_ALLOWED_ORIGINS",
                " https://app.yellaride.com , ,   , https://admin.yellaride.com ");

        CorsConfigurationSource source =
                configuration.corsConfigurationSource(environment);

        CorsConfiguration cors = source.getCorsConfiguration(
                MockServerWebExchange.from(
                        MockServerHttpRequest.get("/api/v1/users").build()));

        assertNotNull(cors);
        assertEquals(
                List.of("https://app.yellaride.com", "https://admin.yellaride.com"),
                cors.getAllowedOrigins());
        assertEquals(Boolean.TRUE, cors.getAllowCredentials());
        assertEquals(3600L, cors.getMaxAge());
    }
}
