package com.mobility.driverservice.dto;

import java.util.UUID;

import jakarta.validation.constraints.NotNull;

public class DriverVehicleRequest {

    @NotNull(message = "Vehicle ID is required")
    private UUID vehicleId;

    public UUID getVehicleId() {
        return vehicleId;
    }

    public void setVehicleId(UUID vehicleId) {
        this.vehicleId = vehicleId;
    }
}