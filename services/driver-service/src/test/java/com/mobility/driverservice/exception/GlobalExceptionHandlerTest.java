package com.mobility.driverservice.exception;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Map;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.BeanWrapperImpl;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.core.MethodParameter;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler =
            new GlobalExceptionHandler();

    static Stream<RuntimeException> notFoundExceptions() {
        return Stream.of(
                new DriverNotFoundException("Driver not found"),
                new UserAccountNotFoundException("User account not found"),
                new DriverVehicleAssignmentNotFoundException(
                        "Vehicle assignment not found"
                )
        );
    }

    static Stream<RuntimeException> conflictExceptions() {
        return Stream.of(
                new DriverAlreadyExistsException("Driver already exists"),
                new DuplicateLicenseException("Licence already registered"),
                new VehicleAlreadyAssignedException("Vehicle already assigned")
        );
    }

    @ParameterizedTest
    @MethodSource("notFoundExceptions")
    void shouldReturnNotFoundForResourceNotFoundExceptions(
            RuntimeException exception) {

        ResponseEntity<Map<String, String>> response =
                handler.handleNotFound(exception);

        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertEquals("Not Found", response.getBody().get("error"));
        assertEquals(exception.getMessage(), response.getBody().get("message"));
    }

    @ParameterizedTest
    @MethodSource("conflictExceptions")
    void shouldReturnConflictForDuplicateResourceExceptions(
            RuntimeException exception) {

        ResponseEntity<Map<String, String>> response =
                handler.handleConflict(exception);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals("Conflict", response.getBody().get("error"));
        assertEquals(exception.getMessage(), response.getBody().get("message"));
    }

    @Test
    void shouldReturnForbiddenForAccessDeniedException() {
        AccessDeniedException exception =
                new AccessDeniedException(
                        "You are not allowed to access this driver profile"
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleAccessDenied(exception);

        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertEquals("Forbidden", response.getBody().get("error"));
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

    @Test
    void shouldReturnGenericConflictForDatabaseUniquenessViolation() {
        DataIntegrityViolationException exception =
                new DataIntegrityViolationException(
                        "Sensitive database constraint details"
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleDatabaseConflict(exception);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals("Conflict", response.getBody().get("error"));
        assertEquals(
                "A record with the supplied unique details already exists.",
                response.getBody().get("message")
        );
        assertFalse(
                response.getBody().get("message").contains(
                        "Sensitive database constraint details"
                )
        );
    }

    @Test
    void shouldReturnBadRequestForValidationErrors() {
        Object target = new Object();
        BeanPropertyBindingResult bindingResult =
                new BeanPropertyBindingResult(target, "request");

        bindingResult.addError(
                new FieldError(
                        "request",
                        "availabilityStatus",
                        null,
                        false,
                        null,
                        null,
                        "Availability status is required"
                )
        );

        MethodArgumentNotValidException exception =
                new MethodArgumentNotValidException(
                        (MethodParameter) null,
                        bindingResult
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleValidation(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(
                "Availability status is required",
                response.getBody().get("availabilityStatus")
        );
    }

    @Test
    void shouldReturnAllFieldErrorsForValidationFailure() {
        BeanPropertyBindingResult bindingResult =
                new BeanPropertyBindingResult(new Object(), "request");

        bindingResult.addError(
                new FieldError(
                        "request", "firstName", null,
                        false, null, null, "First name is required"
                )
        );
        bindingResult.addError(
                new FieldError(
                        "request", "phoneNumber", null,
                        false, null, null, "Phone number is invalid"
                )
        );

        MethodArgumentNotValidException exception =
                new MethodArgumentNotValidException(
                        (MethodParameter) null,
                        bindingResult
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleValidation(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(2, response.getBody().size());
        assertEquals("First name is required",
                response.getBody().get("firstName"));
        assertEquals("Phone number is invalid",
                response.getBody().get("phoneNumber"));
    }

    @Test
    void shouldReturnBadRequestForMethodArgumentTypeMismatch() {
        MethodArgumentTypeMismatchException exception =
                new MethodArgumentTypeMismatchException(
                        "not-a-number",
                        Long.class,
                        "driverId",
                        null,
                        null
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleTypeMismatch(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Bad Request", response.getBody().get("error"));
        assertEquals(
                "Invalid value supplied for: driverId",
                response.getBody().get("message")
        );
    }

    @Test
    void shouldReturnConflictForInactiveUser() {
        UserAccountNotActiveException exception =
                new UserAccountNotActiveException(
                        "User account is not active"
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleInactiveUser(exception);

        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals("Conflict", response.getBody().get("error"));
        assertEquals(
                "User account is not active",
                response.getBody().get("message")
        );
    }

    @Test
    void shouldReturnServiceUnavailableForUserProfileFailure() {
        RuntimeException cause =
                new RuntimeException("Connection refused");

        UserProfileServiceUnavailableException exception =
                new UserProfileServiceUnavailableException(
                        "User Profile Service is unavailable",
                        cause
                );

        ResponseEntity<Map<String, String>> response =
                handler.handleUserProfileUnavailable(exception);

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                response.getStatusCode()
        );
        assertEquals(
                "Service Unavailable",
                response.getBody().get("error")
        );
        assertEquals(
                "User Profile Service is unavailable",
                response.getBody().get("message")
        );
        assertSame(cause, exception.getCause());
    }
}
