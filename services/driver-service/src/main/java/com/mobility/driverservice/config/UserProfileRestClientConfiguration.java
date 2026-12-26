
package com.mobility.driverservice.config;

import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

@Configuration
public class UserProfileRestClientConfiguration {

    @Bean
    @LoadBalanced
    public RestClient.Builder userProfileRestClientBuilder() {
        return RestClient.builder();
    }
}
