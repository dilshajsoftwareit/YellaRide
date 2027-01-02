package com.mobility.apigateway;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.route.Route;
import org.springframework.cloud.gateway.route.RouteLocator;

@SpringBootTest(properties = {
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "yellaride.routes.user-profile=http://localhost:18081"
})
class ApiGatewayApplicationTests {

    @Autowired
    private RouteLocator routeLocator;

    @Test
    void contextLoads() {
    }

    @Test
    void userProfileRouteUsesConfiguredDestination() {
        Route route = routeLocator.getRoutes()
                .filter(candidate -> candidate.getId().equals("user-profile-service"))
                .next()
                .block();

        assertNotNull(route, "User Profile route must be registered");
        assertEquals("http://localhost:18081", route.getUri().toString());
    }
}
