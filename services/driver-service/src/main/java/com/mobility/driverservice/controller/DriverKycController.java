
package com.mobility.driverservice.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.driverservice.dto.DriverKycResponse;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverKycService;

@RestController
@RequestMapping("/api/v1/driver/kyc")
public class DriverKycController {

    private final DriverKycService driverKycService;

    public DriverKycController(DriverKycService driverKycService) {
        this.driverKycService = driverKycService;
    }

    /**
     * Retrieves the authenticated driver's current KYC status.
     */
    @GetMapping("/status")
    public ResponseEntity<DriverKycResponse> getKycStatus(
            @AuthenticationPrincipal Jwt jwt) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        DriverKycResponse response =
                driverKycService.getKycStatus(userId);

        return ResponseEntity.ok(response);
    }

    /**
     * Submits the authenticated driver's KYC application for review.
     */
    @PostMapping("/submit")
    public ResponseEntity<DriverKycResponse> submitKyc(
            @AuthenticationPrincipal Jwt jwt) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        DriverKycResponse response =
                driverKycService.submitKyc(userId);

        return ResponseEntity.ok(response);
    }
}
