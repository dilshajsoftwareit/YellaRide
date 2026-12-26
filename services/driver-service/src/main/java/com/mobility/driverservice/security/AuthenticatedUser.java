
package com.mobility.driverservice.security;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

public final class AuthenticatedUser {

    private AuthenticatedUser() {
        // Utility class.
    }

    public static UUID getUserId(Jwt jwt) {

        if (jwt == null
                || jwt.getSubject() == null
                || jwt.getSubject().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authenticated user identity is missing."
            );
        }

        try {
            return UUID.fromString(jwt.getSubject());

        } catch (IllegalArgumentException exception) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid authenticated user identity."
            );
        }
    }
}
