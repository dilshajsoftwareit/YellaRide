package com.mobility.vehicleservice.security;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.server.ResponseStatusException;

class AuthenticatedDriverProviderTest {

    private final AuthenticatedDriverProvider provider =
            new AuthenticatedDriverProvider("driverId");

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void driverWithValidJwtAndDriverIdCanAccessDriverIdentity() {
        UUID driverId = UUID.randomUUID();
        setJwtAuthentication(driverId.toString(), "ROLE_DRIVER");

        assertEquals(driverId, provider.requireDriverId());
    }

    @Test
    void adminWithDriverIdClaimCannotUseDriverIdentity() {
        setJwtAuthentication(UUID.randomUUID().toString(), "ROLE_ADMIN");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                provider::requireDriverId);

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void operationsWithDriverIdClaimCannotUseDriverIdentity() {
        setJwtAuthentication(UUID.randomUUID().toString(), "ROLE_OPERATIONS");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                provider::requireDriverId);

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void driverWithoutDriverIdClaimIsForbidden() {
        setJwtAuthentication(null, "ROLE_DRIVER");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                provider::requireDriverId);

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void driverWithMalformedDriverIdClaimIsForbidden() {
        setJwtAuthentication("not-a-uuid", "ROLE_DRIVER");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                provider::requireDriverId);

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void nonJwtAuthenticationIsUnauthorized() {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(
                        "user",
                        "credentials",
                        List.of(new SimpleGrantedAuthority("ROLE_DRIVER"))));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                provider::requireDriverId);

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
    }

    @Test
    void roleChecksRemainAvailableForAdminAndOperations() {
        setJwtAuthentication(UUID.randomUUID().toString(), "ROLE_ADMIN");
        assertTrue(provider.isAdmin());
        assertFalse(provider.isDriver());

        setJwtAuthentication(UUID.randomUUID().toString(), "ROLE_OPERATIONS");
        assertTrue(provider.isAdminOrOperations());
        assertFalse(provider.isAdmin());
    }

    private void setJwtAuthentication(String driverId, String role) {
        Jwt.Builder jwtBuilder = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "test-user");

        if (driverId != null) {
            jwtBuilder.claim("driverId", driverId);
        }

        Jwt jwt = jwtBuilder.build();

        JwtAuthenticationToken authentication =
                new JwtAuthenticationToken(
                        jwt,
                        List.of(new SimpleGrantedAuthority(role)));

        SecurityContextHolder.getContext()
                .setAuthentication(authentication);
    }
}
