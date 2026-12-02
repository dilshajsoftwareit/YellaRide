

package com.mobility.userprofileservice.exception;

import java.time.OffsetDateTime;

import java.util.LinkedHashMap;

import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;

import jakarta.validation.ConstraintViolationException;

import org.springframework.dao.DataIntegrityViolationException;

import org.springframework.http.HttpStatus;

import org.springframework.http.ResponseEntity;

import org.springframework.http.converter.HttpMessageNotReadableException;

import org.springframework.web.bind.MethodArgumentNotValidException;

import org.springframework.web.bind.annotation.ExceptionHandler;

import org.springframework.web.bind.annotation.RestControllerAdvice;

import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice

public class GlobalExceptionHandler {

    // 1. Validation errors from @Valid request bodies

    @ExceptionHandler(MethodArgumentNotValidException.class)

    public ResponseEntity<ErrorResponse> handleValidationException(

            MethodArgumentNotValidException ex,

            HttpServletRequest request) {

        Map<String, String> validationErrors = new LinkedHashMap<>();

        ex.getBindingResult().getFieldErrors().forEach(error ->

                validationErrors.put(

                        error.getField(),

                        error.getDefaultMessage()

                )

        );

        return buildResponse(

                HttpStatus.BAD_REQUEST,

                "Validation failed",

                request,

                validationErrors

        );

    }

    // 2. Illegal arguments and business validation errors

    @ExceptionHandler(IllegalArgumentException.class)

    public ResponseEntity<ErrorResponse> handleIllegalArgumentException(

            IllegalArgumentException ex,

            HttpServletRequest request) {

        return buildResponse(

                HttpStatus.BAD_REQUEST,

                ex.getMessage(),

                request,

                Map.of()

        );

    }

    // 3. Constraint validation errors

    @ExceptionHandler(ConstraintViolationException.class)

    public ResponseEntity<ErrorResponse> handleConstraintViolationException(

            ConstraintViolationException ex,

            HttpServletRequest request) {

        return buildResponse(

                HttpStatus.BAD_REQUEST,

                ex.getMessage(),

                request,

                Map.of()

        );

    }

    // 4. Invalid JSON request

    @ExceptionHandler(HttpMessageNotReadableException.class)

    public ResponseEntity<ErrorResponse> handleInvalidJson(

            HttpMessageNotReadableException ex,

            HttpServletRequest request) {

        return buildResponse(

                HttpStatus.BAD_REQUEST,

                "Invalid or malformed JSON request",

                request,

                Map.of()

        );

    }

    // 5. Database constraint violations

    @ExceptionHandler(DataIntegrityViolationException.class)

    public ResponseEntity<ErrorResponse> handleDatabaseException(

            DataIntegrityViolationException ex,

            HttpServletRequest request) {

        return buildResponse(

                HttpStatus.CONFLICT,

                "Database constraint violation. Check for duplicate or invalid data.",

                request,

                Map.of()

        );

    }

    // 6. Invalid UUID or request parameter type

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)

    public ResponseEntity<ErrorResponse> handleTypeMismatch(

            MethodArgumentTypeMismatchException ex,

            HttpServletRequest request) {

        return buildResponse(

                HttpStatus.BAD_REQUEST,

                "Invalid value for parameter: " + ex.getName(),

                request,

                Map.of()

        );

    }

    // 7. Unexpected server errors

    @ExceptionHandler(Exception.class)

    public ResponseEntity<ErrorResponse> handleGeneralException(

            Exception ex,

            HttpServletRequest request) {

        return buildResponse(

                HttpStatus.INTERNAL_SERVER_ERROR,

                "An unexpected internal server error occurred",

                request,

                Map.of()

        );

    }

    // Common response builder

    private ResponseEntity<ErrorResponse> buildResponse(

            HttpStatus status,

            String message,

            HttpServletRequest request,

            Map<String, String> validationErrors) {

        ErrorResponse response = new ErrorResponse(

                OffsetDateTime.now(),

                status.value(),

                status.getReasonPhrase(),

                message,

                request.getRequestURI(),

                validationErrors

        );

        return ResponseEntity.status(status).body(response);

    }

    // Standard error response structure

    public record ErrorResponse(

            OffsetDateTime timestamp,

            int status,

            String error,

            String message,

            String path,

            Map<String, String> validationErrors

    ) {

    }

}
