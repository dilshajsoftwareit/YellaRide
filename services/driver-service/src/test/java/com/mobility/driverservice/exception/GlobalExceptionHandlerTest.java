
package com.mobility.driverservice.exception;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler =
            new GlobalExceptionHandler();

    @Test
    void shouldReturnForbiddenForAccessDeniedException() {

        AccessDeniedException exception =
                new AccessDeniedException(
                        "You are not allowed to access this driver profile"
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleAccessDenied(exception);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());

        assertEquals(
                "Forbidden",
                response.getBody().get("error")
        );

        assertEquals(
                "You are not allowed to access this driver profile",
                response.getBody().get("message")
        );
    }

    @Test
    void shouldReturnDefaultMessageWhenAccessDeniedMessageIsNull() {

        AccessDeniedException exception =
                new AccessDeniedException(null);

        ResponseEntity<Map<String, String>> response =
                handler.handleAccessDenied(exception);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());

        assertEquals(
                "You are not authorized to access this resource.",
                response.getBody().get("message")
        );
    }
}
