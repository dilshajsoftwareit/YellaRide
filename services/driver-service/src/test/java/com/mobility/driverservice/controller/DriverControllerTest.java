package com.mobility.driverservice.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;

import com.mobility.driverservice.dto.DriverRegistrationRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.dto.DriverUpdateRequest;
import com.mobility.driverservice.service.DriverService;

@ExtendWith(MockitoExtension.class)
class DriverControllerTest {

    @Mock
    private DriverService driverService;

    @InjectMocks
    private DriverController controller;

    private UUID userId;
    private UUID driverId;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        driverId = UUID.randomUUID();

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(userId.toString())
                .build();
    }

    @Test
    void registerDriverReturnsCreatedResponse() {
        DriverRegistrationRequest request = new DriverRegistrationRequest();
        DriverResponse expected = new DriverResponse();
        expected.setId(driverId);
        expected.setUserId(userId);

        when(driverService.registerDriver(userId, request))
                .thenReturn(expected);

        ResponseEntity<DriverResponse> response =
                controller.registerDriver(jwt, request);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverService).registerDriver(userId, request);
    }

    @Test
    void getDriverByIdReturnsDriverResponse() {
        DriverResponse expected = new DriverResponse();
        expected.setId(driverId);
        expected.setUserId(userId);

        when(driverService.getDriverById(driverId, userId))
                .thenReturn(expected);

        ResponseEntity<DriverResponse> response =
                controller.getDriverById(jwt, driverId);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverService).getDriverById(driverId, userId);
    }

    @Test
    void getDriverByUserIdReturnsDriverResponse() {
        DriverResponse expected = new DriverResponse();
        expected.setId(driverId);
        expected.setUserId(userId);

        when(driverService.getDriverByUserId(userId, userId))
                .thenReturn(expected);

        ResponseEntity<DriverResponse> response =
                controller.getDriverByUserId(jwt, userId);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverService).getDriverByUserId(userId, userId);
    }

    @Test
    void updateDriverReturnsUpdatedResponse() {
        DriverUpdateRequest request = new DriverUpdateRequest();
        request.setLicenseNumber("DL1234567890");

        DriverResponse expected = new DriverResponse();
        expected.setId(driverId);
        expected.setUserId(userId);

        when(driverService.updateDriver(driverId, userId, request))
                .thenReturn(expected);

        ResponseEntity<DriverResponse> response =
                controller.updateDriver(jwt, driverId, request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverService).updateDriver(driverId, userId, request);
    }
}
