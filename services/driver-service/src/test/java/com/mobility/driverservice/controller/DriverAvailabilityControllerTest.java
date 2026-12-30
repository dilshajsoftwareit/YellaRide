
package com.mobility.driverservice.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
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

import com.mobility.driverservice.dto.AvailabilityRequest;
import com.mobility.driverservice.dto.AvailabilityResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.service.DriverAvailabilityService;

@ExtendWith(MockitoExtension.class)
class DriverAvailabilityControllerTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID DRIVER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Mock
    private DriverAvailabilityService availabilityService;

    @Mock
    private DriverRepository driverRepository;

    private DriverAvailabilityController controller;
    private Driver driver;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverAvailabilityController(
                availabilityService,
                driverRepository
        );

        driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setUserId(USER_ID);

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(USER_ID.toString())
                .build();
    }

    @Test
    void shouldUpdateAvailabilityForAuthenticatedDriver() {
        AvailabilityRequest request = new AvailabilityRequest();
        request.setAvailabilityStatus(AvailabilityStatus.values()[0]);

        AvailabilityResponse expected = new AvailabilityResponse();
        expected.setDriverId(DRIVER_ID);
        expected.setAvailabilityStatus(AvailabilityStatus.values()[0]);

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(availabilityService.updateAvailability(DRIVER_ID, request))
                .thenReturn(expected);

        ResponseEntity<AvailabilityResponse> response =
                controller.updateAvailability(jwt, request);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverRepository).findByUserId(USER_ID);
        verify(availabilityService).updateAvailability(DRIVER_ID, request);
    }

    @Test
    void shouldRetrieveAvailabilityForAuthenticatedDriver() {
        AvailabilityResponse expected = new AvailabilityResponse();
        expected.setDriverId(DRIVER_ID);

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(availabilityService.getAvailability(DRIVER_ID))
                .thenReturn(expected);

        ResponseEntity<AvailabilityResponse> response =
                controller.getAvailability(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverRepository).findByUserId(USER_ID);
        verify(availabilityService).getAvailability(DRIVER_ID);
    }

    @Test
    void shouldRecordHeartbeatForAuthenticatedDriver() {
        AvailabilityResponse expected = new AvailabilityResponse();
        expected.setDriverId(DRIVER_ID);

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(availabilityService.recordHeartbeat(DRIVER_ID))
                .thenReturn(expected);

        ResponseEntity<AvailabilityResponse> response =
                controller.heartbeat(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(driverRepository).findByUserId(USER_ID);
        verify(availabilityService).recordHeartbeat(DRIVER_ID);
        verifyNoMoreInteractions(availabilityService, driverRepository);
    }

    @Test
    void shouldThrowWhenDriverDoesNotExistDuringUpdate() {
        AvailabilityRequest request = new AvailabilityRequest();
        request.setAvailabilityStatus(AvailabilityStatus.values()[0]);

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> controller.updateAvailability(jwt, request)
        );

        verifyNoInteractions(availabilityService);
    }

    @Test
    void shouldThrowWhenDriverDoesNotExistDuringRetrieval() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> controller.getAvailability(jwt)
        );

        verifyNoInteractions(availabilityService);
    }

    @Test
    void shouldThrowWhenDriverDoesNotExistDuringHeartbeat() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> controller.heartbeat(jwt)
        );

        verify(driverRepository).findByUserId(USER_ID);
        verifyNoInteractions(availabilityService);
    }

    @Test
    void shouldRejectNullJwtDuringRetrieval() {
        assertThrows(
                ResponseStatusException.class,
                () -> controller.getAvailability(null)
        );

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void shouldRejectNullJwtDuringHeartbeat() {
        assertThrows(
                ResponseStatusException.class,
                () -> controller.heartbeat(null)
        );

        verifyNoInteractions(driverRepository, availabilityService);
    }

    @Test
    void shouldRejectInvalidJwtSubjectDuringUpdate() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject("invalid-user-id")
                .build();

        assertThrows(
                ResponseStatusException.class,
                () -> controller.updateAvailability(
                        invalidJwt,
                        new AvailabilityRequest()
                )
        );

        verifyNoInteractions(driverRepository, availabilityService);
    }
}
