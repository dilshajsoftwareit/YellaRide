package com.mobility.driverservice.dto;

import jakarta.validation.constraints.Size;

public class DriverKycReviewDecisionRequest {

    private boolean approved;

    @Size(max = 500, message = "Rejection reason cannot exceed 500 characters.")
    private String reason;

    public boolean isApproved() {
        return approved;
    }

    public void setApproved(boolean approved) {
        this.approved = approved;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }
}
