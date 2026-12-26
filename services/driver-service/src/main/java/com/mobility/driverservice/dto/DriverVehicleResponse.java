package com.mobility.driverservice.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public class DriverVehicleResponse {

    private UUID driverId;
    private UUID vehicleId;
    private OffsetDateTime assignedAt;

    public DriverVehicleResponse() {
    }

    public DriverVehicleResponse(
            UUID driverId,
            UUID vehicleId,
            OffsetDateTime assignedAt) {

        this.driverId = driverId;
        this.vehicleId = vehicleId;
        this.assignedAt = assignedAt;
    }

    public UUID getDriverId() {
        return driverId;
    }

    public void setDriverId(UUID driverId) {
        this.driverId = driverId;
    }

    public UUID getVehicleId() {
        return vehicleId;
    }

    public void setVehicleId(UUID vehicleId) {
        this.vehicleId = vehicleId;
    }

    public OffsetDateTime getAssignedAt() {
        return assignedAt;
    }

    public void setAssignedAt(OffsetDateTime assignedAt) {
        this.assignedAt = assignedAt;
    }
}