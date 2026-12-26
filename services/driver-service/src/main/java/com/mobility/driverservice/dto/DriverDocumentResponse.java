
package com.mobility.driverservice.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;

public class DriverDocumentResponse {

    private UUID id;
    private String type;
    private String titleKey;
    private String status;
    private String originalFileName;
    private String fileUri;
    private String documentNumber;
    private String issuingState;
    private LocalDate expiryDate;
    private String rejectionReason;
    private OffsetDateTime updatedAt;

    public DriverDocumentResponse() {
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public String getTitleKey() {
        return titleKey;
    }

    public void setTitleKey(String titleKey) {
        this.titleKey = titleKey;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getOriginalFileName() {
        return originalFileName;
    }

    public void setOriginalFileName(String originalFileName) {
        this.originalFileName = originalFileName;
    }

    public String getFileUri() {
        return fileUri;
    }

    public void setFileUri(String fileUri) {
        this.fileUri = fileUri;
    }

    public String getDocumentNumber() {
        return documentNumber;
    }

    public void setDocumentNumber(String documentNumber) {
        this.documentNumber = documentNumber;
    }

    public String getIssuingState() {
        return issuingState;
    }

    public void setIssuingState(String issuingState) {
        this.issuingState = issuingState;
    }

    public LocalDate getExpiryDate() {
        return expiryDate;
    }

    public void setExpiryDate(LocalDate expiryDate) {
        this.expiryDate = expiryDate;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(OffsetDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    // Converts backend document types into frontend values.
    public static String mapDocumentType(DriverDocumentType type) {
        if (type == null) {
            return null;
        }

        return type.name().toLowerCase();
    }

    // Converts backend document statuses into frontend values.
    public static String mapDocumentStatus(DriverDocumentStatus status) {
        if (status == null) {
            return "not_uploaded";
        }

        return switch (status) {
            case UPLOADED, PENDING, UNDER_REVIEW -> "pending";
            case APPROVED -> "verified";
            case REJECTED, VERIFICATION_FAILED -> "rejected";
            case EXPIRED -> "expired";
        };
    }

    public static String mapTitleKey(DriverDocumentType type) {
        if (type == null) {
            return null;
        }

        return switch (type) {
            case LICENCE -> "driver.documents.licence";
            case RC -> "driver.documents.rc";
            case AADHAAR -> "driver.documents.aadhaar";
            case PAN -> "driver.documents.pan";
        };
    }
}
