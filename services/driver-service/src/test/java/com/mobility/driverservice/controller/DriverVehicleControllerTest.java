package com.mobility.driverservice.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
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

import com.mobility.driverservice.dto.DriverVehicleRequest;
import com.mobility.driverservice.dto.DriverVehicleResponse;
import com.mobility.driverservice.service.DriverVehicleAssignmentService;

@ExtendWith(MockitoExtension.class)
class DriverVehicleControllerTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID DRIVER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final UUID VEHICLE_ID =
            UUID.fromString("33333333-3333-3333-3333-333333333333");

    @Mock
    private DriverVehicleAssignmentService assignmentService;

    private DriverVehicleController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverVehicleController(assignmentService);

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(USER_ID.toString())
                .build();
    }

    private DriverVehicleRequest request() {
        DriverVehicleRequest request = new DriverVehicleRequest();
        request.setVehicleId(VEHICLE_ID);
        return request;
    }

    private DriverVehicleResponse response() {
        return new DriverVehicleResponse(
                DRIVER_ID,
                VEHICLE_ID,
                OffsetDateTime.parse("2026-12-29T10:00:00Z")
        );
    }

    @Test
    void shouldAssignVehicleToAuthenticatedDriver() {
        DriverVehicleRequest request = request();
        DriverVehicleResponse expected = response();

        when(assignmentService.assignVehicle(USER_ID, request))
                .thenReturn(expected);

        ResponseEntity<DriverVehicleResponse> actual =
                controller.assignVehicle(jwt, request);

        assertEquals(HttpStatus.OK, actual.getStatusCode());
        assertSame(expected, actual.getBody());
        assertEquals(DRIVER_ID, actual.getBody().getDriverId());
        assertEquals(VEHICLE_ID, actual.getBody().getVehicleId());

        verify(assignmentService).assignVehicle(USER_ID, request);
    }

    @Test
    void shouldRetrieveVehicleForAuthenticatedDriver() {
        DriverVehicleResponse expected = response();

        when(assignmentService.getAssignedVehicle(USER_ID))
                .thenReturn(expected);

        ResponseEntity<DriverVehicleResponse> actual =
                controller.getAssignedVehicle(jwt);

        assertEquals(HttpStatus.OK, actual.getStatusCode());
        assertSame(expected, actual.getBody());
        assertNotNull(actual.getBody().getAssignedAt());

        verify(assignmentService).getAssignedVehicle(USER_ID);
    }

    @Test
    void shouldRemoveVehicleAssignmentAndReturnNoContent() {
        ResponseEntity<Void> actual =
                controller.removeVehicleAssignment(jwt);

        assertEquals(HttpStatus.NO_CONTENT, actual.getStatusCode());
        verify(assignmentService).removeVehicleAssignment(USER_ID);
    }

    @Test
    void shouldRejectNullJwtWhenAssigningVehicle() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.assignVehicle(null, request())
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(assignmentService);
    }

    @Test
    void shouldRejectInvalidJwtSubjectWhenRetrievingVehicle() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject("not-a-uuid")
                .build();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getAssignedVehicle(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(assignmentService);
    }

    @Test
    void shouldRejectBlankJwtSubjectWhenRemovingVehicle() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(" ")
                .build();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.removeVehicleAssignment(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(assignmentService);
    }

    @Test
    void shouldPropagateAssignmentServiceException() {
        RuntimeException expected =
                new RuntimeException("Vehicle assignment failed");

        DriverVehicleRequest request = request();

        when(assignmentService.assignVehicle(USER_ID, request))
                .thenThrow(expected);

        RuntimeException actual = assertThrows(
                RuntimeException.class,
                () -> controller.assignVehicle(jwt, request)
        );

        assertSame(expected, actual);
        verify(assignmentService).assignVehicle(USER_ID, request);
    }
}
