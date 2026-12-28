package com.mobility.driverservice.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverPersonalDetailsRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.service.DriverProfileDetailsService;
import com.mobility.driverservice.service.DriverService;

@ExtendWith(MockitoExtension.class)
class DriverProfileControllerTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Mock
    private DriverService driverService;

    @Mock
    private DriverProfileDetailsService profileDetailsService;

    private DriverProfileController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverProfileController(
                driverService,
                profileDetailsService
        );

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(USER_ID.toString())
                .build();
    }

    @Test
    void shouldRetrieveAuthenticatedDriverProfile() {
        DriverResponse expected = new DriverResponse();
        expected.setUserId(USER_ID);

        when(driverService.getDriverByUserId(USER_ID, USER_ID))
                .thenReturn(expected);

        ResponseEntity<DriverResponse> response =
                controller.getMyProfile(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverService).getDriverByUserId(USER_ID, USER_ID);
        verifyNoInteractions(profileDetailsService);
    }

    @Test
    void shouldUpdateAuthenticatedDriverPersonalDetails() {
        DriverPersonalDetailsRequest request =
                new DriverPersonalDetailsRequest();
        request.setGender("female");
        request.setEmergencyContactPhone("9876543210");

        DriverResponse expected = new DriverResponse();
        expected.setUserId(USER_ID);

        when(profileDetailsService.updatePersonalDetails(USER_ID, request))
                .thenReturn(expected);

        ResponseEntity<DriverResponse> response =
                controller.updateMyProfile(jwt, request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(profileDetailsService)
                .updatePersonalDetails(USER_ID, request);
        verifyNoInteractions(driverService);
    }

    @Test
    void shouldRejectNullJwtWhenRetrievingProfile() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getMyProfile(null)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverService, profileDetailsService);
    }

    @Test
    void shouldRejectInvalidJwtSubjectWhenUpdatingProfile() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject("not-a-uuid")
                .build();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.updateMyProfile(
                        invalidJwt,
                        new DriverPersonalDetailsRequest()
                )
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverService, profileDetailsService);
    }

    @Test
    void shouldPropagateProfileServiceException() {
        RuntimeException expected =
                new RuntimeException("Profile update failed");

        DriverPersonalDetailsRequest request =
                new DriverPersonalDetailsRequest();

        when(profileDetailsService.updatePersonalDetails(USER_ID, request))
                .thenThrow(expected);

        RuntimeException actual = assertThrows(
                RuntimeException.class,
                () -> controller.updateMyProfile(jwt, request)
        );

        assertSame(expected, actual);
    }
}
