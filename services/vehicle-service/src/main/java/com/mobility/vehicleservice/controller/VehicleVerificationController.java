package com.mobility.vehicleservice.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.vehicleservice.dto.VehicleVerificationRequest;
import com.mobility.vehicleservice.dto.VehicleVerificationResponse;
import com.mobility.vehicleservice.service.VehicleVerificationService;

import jakarta.validation.Valid;

@RestController
@Validated
@RequestMapping("/api/v1/vehicle-verifications")
public class VehicleVerificationController {

    private final VehicleVerificationService verificationService;

    public VehicleVerificationController(
            VehicleVerificationService verificationService) {
        this.verificationService = verificationService;
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping
    public ResponseEntity<VehicleVerificationResponse> recordVerification(
            @Valid @RequestBody VehicleVerificationRequest request) {

        VehicleVerificationResponse response =
                verificationService.recordVerification(request);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/document/{documentId}")
    public ResponseEntity<List<VehicleVerificationResponse>> getVerificationHistory(
            @PathVariable UUID documentId) {

        return ResponseEntity.ok(
                verificationService.getVerificationHistory(documentId));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/document/{documentId}/latest")
    public ResponseEntity<VehicleVerificationResponse> getLatestVerification(
            @PathVariable UUID documentId) {

        return ResponseEntity.ok(
                verificationService.getLatestVerification(documentId));
    }
}
