package com.mobility.driverservice.integration;

import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.mobility.driverservice.dto.UserProfileLookupResponse;

@Component
public class UserProfileClient {

    private final RestClient restClient;

    public UserProfileClient(
            RestClient.Builder userProfileRestClientBuilder,
            @Value("${user-profile.base-url:http://user-profile-service}")
            String baseUrl) {

        this.restClient = userProfileRestClientBuilder
                .baseUrl(baseUrl)
                .build();
    }

    public UserProfileLookupResponse getUserById(UUID userId) {

        return restClient.get()
                .uri("/api/v1/users/{userId}", userId)
                .retrieve()
                .body(UserProfileLookupResponse.class);
    }

    public Optional<UserProfileLookupResponse> findUserByPhoneNumber(
            String phoneNumber) {

        UserProfileLookupResponse response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/api/v1/users/by-phone/{phoneNumber}")
                        .build(phoneNumber))
                .retrieve()
                .onStatus(
                        status -> status.value() == HttpStatus.NOT_FOUND.value(),
                        (request, clientResponse) -> {
                            // A missing user is an expected lookup result.
                        })
                .body(UserProfileLookupResponse.class);

        return Optional.ofNullable(response);
    }
}