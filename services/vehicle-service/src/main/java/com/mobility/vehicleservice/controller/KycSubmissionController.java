package com.mobility.vehicleservice.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.vehicleservice.dto.KycStatusResponse;
import com.mobility.vehicleservice.service.KycSubmissionService;

@RestController
@RequestMapping("/kyc")
@PreAuthorize("hasRole('DRIVER')")
public class KycSubmissionController {

    private final KycSubmissionService kycSubmissionService;

    public KycSubmissionController(
            KycSubmissionService kycSubmissionService) {
        this.kycSubmissionService = kycSubmissionService;
    }

    @PostMapping("/submit")
    public ResponseEntity<KycStatusResponse> submitKyc() {
        return ResponseEntity.ok(kycSubmissionService.submitKyc());
    }
}
