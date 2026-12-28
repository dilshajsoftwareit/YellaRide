package com.mobility.driverservice.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class DriverKycReviewDecisionRequest {

    @NotNull(message = "Approval decision is required.")
    private Boolean approved;

    @Size(max = 500, message = "Rejection reason cannot exceed 500 characters.")
    private String reason;

    public Boolean getApproved() {
        return approved;
    }

    public void setApproved(Boolean approved) {
        this.approved = approved;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }
}
