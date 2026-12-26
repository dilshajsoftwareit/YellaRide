
package com.mobility.driverservice.controller;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverRegistrationRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.dto.DriverUpdateRequest;
import com.mobility.driverservice.service.DriverService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/drivers")
public class DriverController {

    private final DriverService driverService;

    public DriverController(DriverService driverService) {
        this.driverService = driverService;
    }

    @PostMapping("/register")
    public ResponseEntity<DriverResponse> registerDriver(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody DriverRegistrationRequest request) {

        UUID authenticatedUserId = extractAuthenticatedUserId(jwt);

        DriverResponse response = driverService.registerDriver(
                authenticatedUserId,
                request
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    @GetMapping("/{driverId}")
    public ResponseEntity<DriverResponse> getDriverById(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID driverId) {

        UUID authenticatedUserId = extractAuthenticatedUserId(jwt);

        DriverResponse response = driverService.getDriverById(
                driverId,
                authenticatedUserId
        );

        return ResponseEntity.ok(response);
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<DriverResponse> getDriverByUserId(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID userId) {

        UUID authenticatedUserId = extractAuthenticatedUserId(jwt);

        DriverResponse response = driverService.getDriverByUserId(
                userId,
                authenticatedUserId
        );

        return ResponseEntity.ok(response);
    }

    @PutMapping("/{driverId}")
    public ResponseEntity<DriverResponse> updateDriver(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID driverId,
            @Valid @RequestBody DriverUpdateRequest request) {

        UUID authenticatedUserId = extractAuthenticatedUserId(jwt);

        DriverResponse response = driverService.updateDriver(
                driverId,
                authenticatedUserId,
                request
        );

        return ResponseEntity.ok(response);
    }

    private UUID extractAuthenticatedUserId(Jwt jwt) {

        if (jwt == null
                || jwt.getSubject() == null
                || jwt.getSubject().isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authenticated user identity is missing"
            );
        }

        try {
            return UUID.fromString(jwt.getSubject());

        } catch (IllegalArgumentException ex) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid authenticated user identity"
            );
        }
    }
}
