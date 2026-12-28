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

import com.mobility.driverservice.dto.DriverKycResponse;
import com.mobility.driverservice.service.DriverKycService;

@ExtendWith(MockitoExtension.class)
class DriverKycControllerTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Mock
    private DriverKycService driverKycService;

    private DriverKycController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverKycController(driverKycService);

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(USER_ID.toString())
                .build();
    }

    @Test
    void shouldSubmitKycForAuthenticatedUser() {
        DriverKycResponse expected =
                new DriverKycResponse("PENDING_REVIEW");

        when(driverKycService.submitKyc(USER_ID))
                .thenReturn(expected);

        ResponseEntity<DriverKycResponse> response =
                controller.submitKyc(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        assertEquals("PENDING_REVIEW",
                response.getBody().getKycStatus());

        verify(driverKycService).submitKyc(USER_ID);
    }

    @Test
    void shouldReturnApprovedKycResponse() {
        DriverKycResponse expected =
                new DriverKycResponse("APPROVED");

        when(driverKycService.submitKyc(USER_ID))
                .thenReturn(expected);

        ResponseEntity<DriverKycResponse> response =
                controller.submitKyc(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("APPROVED", response.getBody().getKycStatus());
    }

    @Test
    void shouldRejectNullJwt() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.submitKyc(null)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldRejectBlankJwtSubject() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(" ")
                .build();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.submitKyc(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldRejectInvalidJwtSubject() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject("not-a-uuid")
                .build();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.submitKyc(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldPropagateKycServiceException() {
        RuntimeException expected =
                new RuntimeException("KYC submission failed");

        when(driverKycService.submitKyc(USER_ID))
                .thenThrow(expected);

        RuntimeException actual = assertThrows(
                RuntimeException.class,
                () -> controller.submitKyc(jwt)
        );

        assertSame(expected, actual);
    }
}
