
package com.mobility.vehicleservice.dto;

import java.util.UUID;

import com.mobility.vehicleservice.enums.DocumentVerificationStatus;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class VehicleVerificationRequest {

    @NotNull(message = "Document ID is required")
    private UUID documentId;

    @NotNull(message = "Verification status is required")
    private DocumentVerificationStatus verificationStatus;

    @NotBlank(message = "Verification source is required")
    @Size(max = 50, message = "Verification source cannot exceed 50 characters")
    private String verificationSource;

    @Size(max = 150, message = "Provider reference cannot exceed 150 characters")
    private String providerReference;

    @Size(max = 1000, message = "Verification message cannot exceed 1000 characters")
    private String verificationMessage;

    public UUID getDocumentId() {
        return documentId;
    }

    public void setDocumentId(UUID documentId) {
        this.documentId = documentId;
    }

    public DocumentVerificationStatus getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(DocumentVerificationStatus verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public String getVerificationSource() {
        return verificationSource;
    }

    public void setVerificationSource(String verificationSource) {
        this.verificationSource = verificationSource;
    }

    public String getProviderReference() {
        return providerReference;
    }

    public void setProviderReference(String providerReference) {
        this.providerReference = providerReference;
    }

    public String getVerificationMessage() {
        return verificationMessage;
    }

    public void setVerificationMessage(String verificationMessage) {
        this.verificationMessage = verificationMessage;
    }
}
