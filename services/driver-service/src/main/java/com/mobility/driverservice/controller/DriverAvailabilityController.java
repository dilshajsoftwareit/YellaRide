package com.mobility.driverservice.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.driverservice.dto.AvailabilityRequest;
import com.mobility.driverservice.dto.AvailabilityResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverAvailabilityService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/driver/availability")
public class DriverAvailabilityController {

    private final DriverAvailabilityService availabilityService;
    private final DriverRepository driverRepository;

    public DriverAvailabilityController(
            DriverAvailabilityService availabilityService,
            DriverRepository driverRepository) {

        this.availabilityService = availabilityService;
        this.driverRepository = driverRepository;
    }

    @PatchMapping
    public ResponseEntity<AvailabilityResponse> updateAvailability(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody AvailabilityRequest request) {

        UUID userId = AuthenticatedUser.getUserId(jwt);
        Driver driver = getDriverByUserId(userId);

        AvailabilityResponse response =
                availabilityService.updateAvailability(
                        driver.getId(),
                        request);

        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<AvailabilityResponse> getAvailability(
            @AuthenticationPrincipal Jwt jwt) {

        UUID userId = AuthenticatedUser.getUserId(jwt);
        Driver driver = getDriverByUserId(userId);

        AvailabilityResponse response =
                availabilityService.getAvailability(driver.getId());

        return ResponseEntity.ok(response);
    }

    @PostMapping("/heartbeat")
    public ResponseEntity<AvailabilityResponse> heartbeat(
            @AuthenticationPrincipal Jwt jwt) {

        UUID userId = AuthenticatedUser.getUserId(jwt);
        Driver driver = getDriverByUserId(userId);

        AvailabilityResponse response =
                availabilityService.recordHeartbeat(driver.getId());

        return ResponseEntity.ok(response);
    }

    private Driver getDriverByUserId(UUID userId) {

        return driverRepository.findByUserId(userId)
                .orElseThrow(() ->
                        new DriverNotFoundException(
                                "Driver not found for user ID: " + userId));
    }
}
