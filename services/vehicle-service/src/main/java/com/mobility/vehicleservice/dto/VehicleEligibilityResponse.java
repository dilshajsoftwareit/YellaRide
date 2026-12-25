
package com.mobility.vehicleservice.dto;

import java.util.List;
import java.util.UUID;

public class VehicleEligibilityResponse {

    private UUID vehicleId;
    private boolean eligible;
    private List<String> reasons;

    public VehicleEligibilityResponse() {
    }

    public VehicleEligibilityResponse(
            UUID vehicleId,
            boolean eligible,
            List<String> reasons) {

        this.vehicleId = vehicleId;
        this.eligible = eligible;
        this.reasons = reasons;
    }

    public UUID getVehicleId() {
        return vehicleId;
    }

    public void setVehicleId(UUID vehicleId) {
        this.vehicleId = vehicleId;
    }

    public boolean isEligible() {
        return eligible;
    }

    public void setEligible(boolean eligible) {
        this.eligible = eligible;
    }

    public List<String> getReasons() {
        return reasons;
    }

    public void setReasons(List<String> reasons) {
        this.reasons = reasons;
    }
}
