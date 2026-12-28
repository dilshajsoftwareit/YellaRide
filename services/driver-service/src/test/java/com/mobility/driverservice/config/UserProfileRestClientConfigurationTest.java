package com.mobility.driverservice.config;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class UserProfileRestClientConfigurationTest {

    @Test
    void createsRestClientBuilder() {
        UserProfileRestClientConfiguration configuration =
                new UserProfileRestClientConfiguration();

        RestClient.Builder builder =
                configuration.userProfileRestClientBuilder();

        assertNotNull(builder);
        assertNotNull(builder.build());
    }
}
