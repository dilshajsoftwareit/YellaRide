
package com.mobility.vehicleservice.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.hibernate.validator.constraints.URL;

public class VehicleDocumentResubmissionRequest {

    @NotBlank(message = "Updated document file URL is required.")
    @Size(
            max = 1000,
            message = "File URL cannot exceed 1000 characters.")
    @URL(
            regexp = "^https?://.+$",
            message = "Document file URL must be a valid HTTP or HTTPS URL.")
    private String fileUrl;

    private LocalDate issueDate;

    private LocalDate expiryDate;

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
