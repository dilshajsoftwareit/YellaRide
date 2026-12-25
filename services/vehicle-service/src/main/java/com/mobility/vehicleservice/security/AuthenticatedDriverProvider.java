package com.mobility.vehicleservice.security;

import java.util.UUID;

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

    public AuthenticatedDriverProvider(
            @Value("${vehicleservice.security.jwt.driver-id-claim:driverId}")
            String driverIdClaim) {
        this.driverIdClaim = driverIdClaim;
    }

    public UUID requireDriverId() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (!(authentication instanceof JwtAuthenticationToken jwtAuthentication)
                || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "A valid driver JWT is required."
            );
        }

        String value = jwtAuthentication.getToken()
                .getClaimAsString(driverIdClaim);

        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Driver identity is missing from the authenticated token."
            );
        }

        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Driver identity in the token is invalid."
            );
        }
    }

    public boolean isAdminOrOperations() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        return authentication != null
                && authentication.getAuthorities().stream()
                .anyMatch(authority ->
                        "ROLE_ADMIN".equals(authority.getAuthority())
                        || "ROLE_OPERATIONS".equals(authority.getAuthority()));
    }
}
