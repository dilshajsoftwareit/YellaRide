
package com.mobility.driverservice.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.driverservice.dto.DriverPersonalDetailsRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverProfileDetailsService;
import com.mobility.driverservice.service.DriverService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/driver/profile")
public class DriverProfileController {

    private final DriverService driverService;
    private final DriverProfileDetailsService profileDetailsService;

    public DriverProfileController(
            DriverService driverService,
            DriverProfileDetailsService profileDetailsService) {

        this.driverService = driverService;
        this.profileDetailsService = profileDetailsService;
    }

    /**
     * Retrieves the authenticated driver's profile.
     */
    @GetMapping
    public ResponseEntity<DriverResponse> getMyProfile(
            @AuthenticationPrincipal Jwt jwt) {

        UUID authenticatedUserId = AuthenticatedUser.getUserId(jwt);

        DriverResponse response = driverService.getDriverByUserId(
                authenticatedUserId,
                authenticatedUserId
        );

        return ResponseEntity.ok(response);
    }

    /**
     * Updates the authenticated driver's personal details.
     */
    @PatchMapping
    public ResponseEntity<DriverResponse> updateMyProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody DriverPersonalDetailsRequest request) {

        UUID authenticatedUserId = AuthenticatedUser.getUserId(jwt);

        DriverResponse response =
                profileDetailsService.updatePersonalDetails(
                        authenticatedUserId,
                        request
                );

        return ResponseEntity.ok(response);
    }
}
