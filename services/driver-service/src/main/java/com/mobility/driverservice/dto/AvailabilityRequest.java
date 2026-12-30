package com.mobility.driverservice.dto;

import com.fasterxml.jackson.annotation.JsonSetter;
import com.mobility.driverservice.enums.AvailabilityStatus;

import jakarta.validation.constraints.NotNull;

public class AvailabilityRequest {

    @NotNull(message = "Availability status is required")
    private AvailabilityStatus availabilityStatus;

    public AvailabilityStatus getAvailabilityStatus() {
        return availabilityStatus;
    }

    public void setAvailabilityStatus(
            AvailabilityStatus availabilityStatus) {
        this.availabilityStatus = availabilityStatus;
    }

    /**
     * Supports the Driver App boolean availability contract.
     * The existing enum remains the internal source of truth.
     */
    @JsonSetter("online")
    public void setOnline(Boolean online) {
        if (online == null) {
            this.availabilityStatus = null;
            return;
        }

        this.availabilityStatus = online
                ? AvailabilityStatus.AVAILABLE
                : AvailabilityStatus.OFFLINE;
    }
}
