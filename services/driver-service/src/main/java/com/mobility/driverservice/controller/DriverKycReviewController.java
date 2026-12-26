package com.mobility.driverservice.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.driverservice.dto.DriverKycReviewDecisionRequest;
import com.mobility.driverservice.dto.DriverKycReviewResponse;
import com.mobility.driverservice.service.DriverKycReviewService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/driver/admin/kyc")
public class DriverKycReviewController {

    private final DriverKycReviewService reviewService;

    public DriverKycReviewController(DriverKycReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    public ResponseEntity<List<DriverKycReviewResponse>> getPendingApplications() {
        return ResponseEntity.ok(reviewService.getPendingApplications());
    }

    @GetMapping("/{driverId}")
    public ResponseEntity<DriverKycReviewResponse> getApplication(
            @PathVariable UUID driverId) {
        return ResponseEntity.ok(reviewService.getApplication(driverId));
    }

    @PutMapping("/{driverId}/documents/{documentId}")
    public ResponseEntity<DriverKycReviewResponse> reviewDocument(
            @PathVariable UUID driverId,
            @PathVariable UUID documentId,
            @Valid @RequestBody DriverKycReviewDecisionRequest request) {

        return ResponseEntity.ok(
                reviewService.reviewDocument(driverId, documentId, request));
    }

    @PutMapping("/{driverId}/decision")
    public ResponseEntity<DriverKycReviewResponse> decideApplication(
            @PathVariable UUID driverId,
            @Valid @RequestBody DriverKycReviewDecisionRequest request) {

        return ResponseEntity.ok(
                reviewService.decideApplication(driverId, request));
    }
}
