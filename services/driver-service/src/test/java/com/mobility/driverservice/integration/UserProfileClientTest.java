package com.mobility.driverservice.integration;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.mobility.driverservice.config.UserProfileRestClientConfiguration;
import com.mobility.driverservice.dto.UserProfileLookupResponse;

class UserProfileClientTest {

    private RestClient.Builder builder;
    private MockRestServiceServer server;
    private UserProfileClient client;

    @BeforeEach
    void setUp() {
        builder = new UserProfileRestClientConfiguration()
                .userProfileRestClientBuilder();

        server = MockRestServiceServer.bindTo(builder).build();

        client = new UserProfileClient(
                builder,
                "http://user-profile-service");
    }

    @Test
    void getUserByIdReturnsUserProfile() {
        UUID userId = UUID.randomUUID();

        server.expect(requestTo(
                "http://user-profile-service/api/v1/users/" + userId))
                .andExpect(method(org.springframework.http.HttpMethod.GET))
                .andRespond(withSuccess(
                        """
                        {
                          "id": "%s",
                          "fullName": "Test Driver",
                          "email": "driver@example.com",
                          "phoneNumber": "9876543210",
                          "accountStatus": "ACTIVE",
                          "phoneVerified": true
                        }
                        """.formatted(userId),
                        MediaType.APPLICATION_JSON));

        UserProfileLookupResponse response = client.getUserById(userId);

        assertNotNull(response);
        assertEquals(userId, response.id());
        assertEquals("Test Driver", response.fullName());
        assertEquals("ACTIVE", response.accountStatus());
        assertTrue(response.phoneVerified());

        server.verify();
    }

    @Test
    void findUserByPhoneNumberReturnsMatchingUser() {
        UUID userId = UUID.randomUUID();

        server.expect(requestTo(
                "http://user-profile-service/api/v1/users/by-phone/9876543210"))
                .andRespond(withSuccess(
                        """
                        {
                          "id": "%s",
                          "fullName": "Test Driver",
                          "accountStatus": "ACTIVE",
                          "phoneVerified": true
                        }
                        """.formatted(userId),
                        MediaType.APPLICATION_JSON));

        Optional<UserProfileLookupResponse> response =
                client.findUserByPhoneNumber("9876543210");

        assertTrue(response.isPresent());
        assertEquals(userId, response.get().id());
        assertEquals("ACTIVE", response.get().accountStatus());

        server.verify();
    }

    @Test
    void findUserByPhoneNumberReturnsEmptyForNotFound() {
        server.expect(requestTo(
                "http://user-profile-service/api/v1/users/by-phone/9876543210"))
                .andRespond(withStatus(
                        org.springframework.http.HttpStatus.NOT_FOUND));

        Optional<UserProfileLookupResponse> response =
                client.findUserByPhoneNumber("9876543210");

        assertTrue(response.isEmpty());

        server.verify();
    }

    @Test
    void findUserByPhoneNumberReturnsEmptyForEmptyResponseBody() {
        server.expect(requestTo(
                "http://user-profile-service/api/v1/users/by-phone/9876543210"))
                .andRespond(withSuccess("", MediaType.APPLICATION_JSON));

        Optional<UserProfileLookupResponse> response =
                client.findUserByPhoneNumber("9876543210");

        assertTrue(response.isEmpty());

        server.verify();
    }
}
