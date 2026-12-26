package com.mobility.driverservice.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.driverservice.dto.BankAccountRequest;
import com.mobility.driverservice.dto.BankAccountResponse;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverPayoutDetailsService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/driver/bank")
public class DriverPayoutController {

    private final DriverPayoutDetailsService payoutDetailsService;

    public DriverPayoutController(
            DriverPayoutDetailsService payoutDetailsService) {
        this.payoutDetailsService = payoutDetailsService;
    }

    @PutMapping
    public ResponseEntity<BankAccountResponse> savePayoutDetails(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody BankAccountRequest request) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        BankAccountResponse response =
                payoutDetailsService.savePayoutDetails(userId, request);

        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<BankAccountResponse> getPayoutDetails(
            @AuthenticationPrincipal Jwt jwt) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        BankAccountResponse response =
                payoutDetailsService.getPayoutDetails(userId);

        return ResponseEntity.ok(response);
    }
}