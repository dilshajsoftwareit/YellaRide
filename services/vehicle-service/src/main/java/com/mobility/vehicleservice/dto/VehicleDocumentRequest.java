
package com.mobility.vehicleservice.dto;

import java.time.LocalDate;
import java.util.UUID;

import com.mobility.vehicleservice.enums.DocumentType;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.hibernate.validator.constraints.URL;

public class VehicleDocumentRequest {

    @NotNull(message = "Vehicle ID is required.")
    private UUID vehicleId;

    @NotNull(message = "Document type is required.")
    private DocumentType documentType;

    @Size(
            max = 100,
            message = "Document number cannot exceed 100 characters.")
    private String documentNumber;

    @NotBlank(message = "Document file URL is required.")
    @Size(
            max = 1000,
            message = "Document file URL cannot exceed 1000 characters.")
    @URL(
            regexp = "^https?://.+$",
            message = "Document file URL must be a valid HTTP or HTTPS URL.")
    private String fileUrl;

    private LocalDate issueDate;

    private LocalDate expiryDate;

    public UUID getVehicleId() {
        return vehicleId;
    }

    public void setVehicleId(UUID vehicleId) {
        this.vehicleId = vehicleId;
    }

    public DocumentType getDocumentType() {
        return documentType;
    }

    public void setDocumentType(DocumentType documentType) {
        this.documentType = documentType;
    }

    public String getDocumentNumber() {
        return documentNumber;
    }

    public void setDocumentNumber(String documentNumber) {
        this.documentNumber = documentNumber;
    }

    public String getFileUrl() {
        return fileUrl;
    }

    public void setFileUrl(String fileUrl) {
        this.fileUrl = fileUrl;
    }

    public LocalDate getIssueDate() {
        return issueDate;
    }

    public void setIssueDate(LocalDate issueDate) {
        this.issueDate = issueDate;
    }

    public LocalDate getExpiryDate() {
        return expiryDate;
    }

    public void setExpiryDate(LocalDate expiryDate) {
        this.expiryDate = expiryDate;
    }
}
