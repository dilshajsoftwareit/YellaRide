package com.mobility.apigateway.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsConfigurationSource;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

/**
 * CORS is configured from environment variables. Keep allowed origins explicit
 * in deployed environments; do not use "*" with credentialed requests.
 */
@Configuration
public class GatewayConfiguration {

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            org.springframework.core.env.Environment environment) {
        CorsConfiguration config = new CorsConfiguration();
        String origins = environment.getProperty(
                "YELLARIDE_CORS_ALLOWED_ORIGINS",
                "http://localhost:3000,http://localhost:5173");
        config.setAllowedOrigins(Arrays.stream(origins.split(","))
                .map(String::trim).filter(value -> !value.isBlank()).toList());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of(
                "Authorization", "Content-Type", "Accept", "Origin",
                "X-Requested-With", "X-Correlation-Id"));
        config.setExposedHeaders(List.of("X-Correlation-Id"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
