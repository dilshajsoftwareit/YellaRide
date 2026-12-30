package com.mobility.vehicleservice.security;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class AuthenticatedDriverProvider {

    private final String driverIdClaim;
    private final String adminIdClaim;

    @Autowired
    public AuthenticatedDriverProvider(
            @Value("${vehicleservice.security.jwt.driver-id-claim:driverId}")
            String driverIdClaim,
            @Value("${vehicleservice.security.jwt.admin-id-claim:adminId}")
            String adminIdClaim) {
        this.driverIdClaim = driverIdClaim;
        this.adminIdClaim = adminIdClaim;
    }

    public AuthenticatedDriverProvider(String driverIdClaim) {
        this(driverIdClaim, "adminId");
    }

    public UUID requireDriverId() {
        JwtAuthenticationToken authentication = requireJwt();

        if (!hasRole(authentication, "ROLE_DRIVER")) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only authenticated Driver users can perform this operation.");
        }

        return parseUuid(
                authentication.getToken().getClaimAsString(driverIdClaim),
                "Driver identity is missing or invalid.");
    }

    public UUID requireAdminId() {
        JwtAuthenticationToken authentication = requireJwt();

        if (!hasRole(authentication, "ROLE_ADMIN")) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only authenticated Admin users can perform this operation.");
        }

        String adminId = authentication.getToken()
                .getClaimAsString(adminIdClaim);

        if (adminId == null || adminId.isBlank()) {
            adminId = authentication.getToken().getSubject();
        }

        return parseUuid(
                adminId,
                "A valid Admin UUID is missing from the authenticated token.");
    }

    public boolean isDriver() {
        return hasRole(
                SecurityContextHolder.getContext().getAuthentication(),
                "ROLE_DRIVER");
    }

    public boolean isAdmin() {
        return hasRole(
                SecurityContextHolder.getContext().getAuthentication(),
                "ROLE_ADMIN");
    }

    public boolean isAdminOrOperations() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        return hasRole(authentication, "ROLE_ADMIN")
                || hasRole(authentication, "ROLE_OPERATIONS");
    }

    private JwtAuthenticationToken requireJwt() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (!(authentication instanceof JwtAuthenticationToken jwtAuthentication)
                || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "A valid authenticated JWT is required.");
        }

        return jwtAuthentication;
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication != null
                && authentication.isAuthenticated()
                && authentication.getAuthorities().stream()
                .anyMatch(authority -> role.equals(authority.getAuthority()));
    }

    private UUID parseUuid(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, message);
        }

        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, message);
        }
    }
}
