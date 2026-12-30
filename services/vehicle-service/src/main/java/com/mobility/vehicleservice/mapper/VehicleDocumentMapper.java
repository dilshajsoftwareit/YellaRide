package com.mobility.vehicleservice.mapper;

import java.util.Objects;

import org.springframework.stereotype.Component;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.entity.VehicleDocument;

@Component
public class VehicleDocumentMapper {

    public VehicleDocumentResponse toResponse(VehicleDocument document) {

        Objects.requireNonNull(
                document, "Vehicle document entity cannot be null.");

        VehicleDocumentResponse response = new VehicleDocumentResponse();

        response.setId(document.getId());
        response.setVehicleId(document.getVehicleId());
        response.setDocumentType(document.getDocumentType());
        response.setPhotoAngle(document.getPhotoAngle());
        response.setDocumentNumber(maskDocumentNumber(
                document.getDocumentNumber()));

        // Legacy external URLs are deliberately not exposed or treated
        // as downloadable through the private storage endpoint.
        response.setFileAvailable(
                document.getStorageKey() != null
                        && !document.getStorageKey().isBlank());

        response.setContentType(document.getContentType());
        response.setFileSizeBytes(document.getFileSizeBytes());
        response.setOriginalFileName(document.getOriginalFileName());
        response.setIssueDate(document.getIssueDate());
        response.setExpiryDate(document.getExpiryDate());
        response.setVerificationStatus(document.getVerificationStatus());
        response.setRejectionReason(document.getRejectionReason());
        response.setVerifiedBy(document.getVerifiedBy());
        response.setVerifiedAt(document.getVerifiedAt());
        response.setSubmittedAt(document.getSubmittedAt());
        response.setCreatedAt(document.getCreatedAt());
        response.setUpdatedAt(document.getUpdatedAt());

        return response;
    }

    private String maskDocumentNumber(String value) {

        if (value == null || value.isBlank()) {
            return value;
        }

        int visibleCharacters = Math.min(4, value.length());
        int maskedCharacters = value.length() - visibleCharacters;

        return "*".repeat(maskedCharacters)
                + value.substring(maskedCharacters);
    }
}
