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

    private static final UUID DIFFERENT_USER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Mock
    private DriverKycService driverKycService;

    private DriverKycController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverKycController(driverKycService);
        jwt = createJwt(USER_ID.toString());
    }

    private Jwt createJwt(String subject) {
        return Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(subject)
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
    void shouldUseJwtSubjectWhenSubmittingKyc() {
        Jwt authenticatedJwt = createJwt(DIFFERENT_USER_ID.toString());

        DriverKycResponse expected =
                new DriverKycResponse("PENDING_REVIEW");

        when(driverKycService.submitKyc(DIFFERENT_USER_ID))
                .thenReturn(expected);

        ResponseEntity<DriverKycResponse> response =
                controller.submitKyc(authenticatedJwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        verify(driverKycService).submitKyc(DIFFERENT_USER_ID);
        verify(driverKycService, never()).submitKyc(USER_ID);
    }

    @Test
    void shouldReturnKycStatusForAuthenticatedUser() {
        DriverKycResponse expected =
                new DriverKycResponse("APPROVED");

        when(driverKycService.getKycStatus(USER_ID))
                .thenReturn(expected);

        ResponseEntity<DriverKycResponse> response =
                controller.getKycStatus(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        assertEquals("APPROVED", response.getBody().getKycStatus());

        verify(driverKycService).getKycStatus(USER_ID);
    }

    @Test
    void shouldUseJwtSubjectWhenRetrievingKycStatus() {
        Jwt authenticatedJwt = createJwt(DIFFERENT_USER_ID.toString());

        DriverKycResponse expected =
                new DriverKycResponse("PENDING_REVIEW");

        when(driverKycService.getKycStatus(DIFFERENT_USER_ID))
                .thenReturn(expected);

        ResponseEntity<DriverKycResponse> response =
                controller.getKycStatus(authenticatedJwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());

        verify(driverKycService).getKycStatus(DIFFERENT_USER_ID);
        verify(driverKycService, never()).getKycStatus(USER_ID);
    }

    @Test
    void shouldRejectNullJwtWhenSubmittingKyc() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.submitKyc(null)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldRejectBlankJwtSubjectWhenSubmittingKyc() {
        Jwt invalidJwt = createJwt(" ");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.submitKyc(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldRejectInvalidJwtSubjectWhenSubmittingKyc() {
        Jwt invalidJwt = createJwt("not-a-uuid");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.submitKyc(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldRejectNullJwtWhenRetrievingKycStatus() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getKycStatus(null)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldRejectInvalidJwtSubjectWhenRetrievingKycStatus() {
        Jwt invalidJwt = createJwt("invalid-user-id");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getKycStatus(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(driverKycService);
    }

    @Test
    void shouldPropagateKycSubmissionServiceException() {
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

    @Test
    void shouldPropagateKycStatusServiceException() {
        RuntimeException expected =
                new RuntimeException("KYC status retrieval failed");

        when(driverKycService.getKycStatus(USER_ID))
                .thenThrow(expected);

        RuntimeException actual = assertThrows(
                RuntimeException.class,
                () -> controller.getKycStatus(jwt)
        );

        assertSame(expected, actual);
    }
}
