
package com.mobility.driverservice.integration;

import java.util.Optional;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.mobility.driverservice.dto.UserProfileLookupResponse;

@Component
public class UserProfileClient {

    private final RestClient restClient;

    public UserProfileClient(
            RestClient.Builder userProfileRestClientBuilder) {

        this.restClient = userProfileRestClientBuilder
                .baseUrl("http://user-profile-service")
                .build();
    }

    /**
     * Fetch an existing user using User ID.
     */
    public UserProfileLookupResponse getUserById(UUID userId) {

        return restClient.get()
                .uri("/api/v1/users/{userId}", userId)
                .retrieve()
                .body(UserProfileLookupResponse.class);
    }

    /**
     * Find a user using their registered phone number.
     * Returns empty when the user does not exist.
     */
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
