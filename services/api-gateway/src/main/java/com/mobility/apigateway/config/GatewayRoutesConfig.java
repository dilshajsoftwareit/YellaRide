package com.mobility.apigateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Routes preserve the public /api/v1 paths. No StripPrefix or RewritePath
 * filters are applied, so downstream controllers receive the same URI.
 *
 * Authentication and resource-level authorization remain the responsibility
 * of the downstream services, which validate the Bearer JWT.
 */
@Configuration
public class GatewayRoutesConfig {

    @Value("${yellaride.routes.user-profile:lb://user-profile-service}")
    private String userProfileUri;

    @Bean
    public RouteLocator yellaRideRoutes(RouteLocatorBuilder builder) {
        return builder.routes()
            .route("user-profile-service", r -> r
                .path("/api/v1/users/**")
                .uri(userProfileUri))
            .route("driver-service", r -> r
                .path("/api/v1/driver/**", "/api/v1/drivers/**")
                .uri("lb://driver-service"))
            .route("vehicle-service", r -> r
                .path("/api/v1/vehicles/**",
                      "/api/v1/documents/**",
                      "/api/v1/ownership/**",
                      "/api/v1/verifications/**")
                .uri("lb://vehicle-service"))
            .route("ride-booking-service", r -> r
                .path("/api/v1/bookings/**")
                .uri("lb://ride-booking-service"))
            .route("trip-management-service", r -> r
                .path("/api/v1/trips/**")
                .uri("lb://trip-management-service"))
            .route("fare-pricing-service", r -> r
                .path("/api/v1/fares/**")
                .uri("lb://fare-pricing-service"))
            .route("payment-wallet-service", r -> r
                .path("/api/v1/payments/**", "/api/v1/wallets/**")
                .uri("lb://payment-wallet-service"))
            .route("safety-sos-service", r -> r
                .path("/api/v1/sos/**", "/api/v1/emergency-contacts/**")
                .uri("lb://safety-sos-service"))
            .route("rating-review-service", r -> r
                .path("/api/v1/reviews/**")
                .uri("lb://rating-review-service"))
            .route("realtime-websocket-server", r -> r
                .path("/ws", "/ws/**")
                .uri("lb:ws://realtime-websocket-server"))
            .build();
    }
}
