package com.mobility.driverservice.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;

public record DriverKycReviewResponse(
        UUID driverId,
        UUID userId,
        String licenseNumber,
        DriverStatus driverStatus,
        VerificationStatus verificationStatus,
        boolean trainingCompleted,
        OffsetDateTime submittedOrCreatedAt,
        List<DriverDocumentResponse> documents,
        String lastKycRejectionReason,
        OffsetDateTime lastKycRejectedAt) {
}