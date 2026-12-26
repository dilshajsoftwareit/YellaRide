
package com.mobility.driverservice.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.context.annotation.Import;
import org.springframework.web.client.RestClient;

import com.mobility.driverservice.config.UserProfileRestClientConfiguration;
import com.mobility.driverservice.dto.UserProfileLookupResponse;

@SpringBootTest(
    classes = UserProfileClientIntegrationTest.TestApplication.class,
    webEnvironment = SpringBootTest.WebEnvironment.NONE,
    properties = {
        "eureka.client.enabled=true",
        "eureka.client.register-with-eureka=false",
        "eureka.client.fetch-registry=true",
        "eureka.client.service-url.defaultZone=${EUREKA_TEST_URL:http://localhost:8761/eureka/}",
        "eureka.client.registry-fetch-interval-seconds=2"
    }
)
class UserProfileClientIntegrationTest {

    @Autowired
    private UserProfileClient userProfileClient;

    @Autowired
    private DiscoveryClient discoveryClient;

    @Autowired
    private RestClient.Builder userProfileRestClientBuilder;

    @Test
    void shouldFetchExistingUserThroughEurekaServiceDiscovery()
            throws InterruptedException {

        // STEP 1: Wait for User Profile Service discovery.
        List<ServiceInstance> instances = List.of();
        long deadline = System.currentTimeMillis() + 20000;

        while (System.currentTimeMillis() < deadline) {
            instances = discoveryClient.getInstances("user-profile-service");

            if (!instances.isEmpty()) {
                break;
            }

            Thread.sleep(500);
        }

        assertFalse(
            instances.isEmpty(),
            "User Profile Service was not discovered through Eureka"
        );

        System.out.println("EUREKA DISCOVERY SUCCESSFUL");

        instances.forEach(instance ->
            System.out.println("Discovered: " + instance.getUri())
        );

        // STEP 2: Generate unique registration details.
        String uniqueValue = UUID.randomUUID().toString();

        String phoneNumber = "+91" + String.format(
            "%010d",
            Math.floorMod(
                UUID.randomUUID().getMostSignificantBits(),
                10_000_000_000L
            )
        );

        String email = "driver.integration."
                + uniqueValue
                + "@example.com";

        // STEP 3: Register a dedicated test user.
        RestClient registrationClient = userProfileRestClientBuilder
                .baseUrl("http://user-profile-service")
                .build();

        Map<?, ?> registrationResponse = registrationClient
                .post()
                .uri("/api/v1/users/register")
                .body(Map.of(
                    "fullName", "Driver Integration Test",
                    "email", email,
                    "phoneNumber", phoneNumber
                ))
                .retrieve()
                .body(Map.class);

        assertNotNull(
            registrationResponse,
            "User registration response must not be null"
        );

        assertNotNull(
            registrationResponse.get("id"),
            "Registered user ID must not be null"
        );

        UUID registeredUserId = UUID.fromString(
            registrationResponse.get("id").toString()
        );

        System.out.println("TEST USER REGISTRATION SUCCESSFUL");
        System.out.println("Registered User ID: " + registeredUserId);

        // STEP 4: Fetch the user through UserProfileClient.
        UserProfileLookupResponse response =
                userProfileClient.getUserById(registeredUserId);

        // STEP 5: Validate the response.
        assertNotNull(response);
        assertEquals(registeredUserId, response.id());
        assertEquals("ACTIVE", response.accountStatus());

        System.out.println("USER PROFILE INTEGRATION TEST PASSED");
        System.out.println("User ID: " + response.id());
        System.out.println("Account Status: " + response.accountStatus());
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration(excludeName = {
        "org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration",
        "org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration",
        "org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration",
        "org.springframework.boot.autoconfigure.amqp.RabbitAutoConfiguration",
        "org.springframework.boot.autoconfigure.security.servlet.SecurityAutoConfiguration"
    })
    @EnableDiscoveryClient
    @Import({
        UserProfileClient.class,
        UserProfileRestClientConfiguration.class
    })
    static class TestApplication {
    }
}
