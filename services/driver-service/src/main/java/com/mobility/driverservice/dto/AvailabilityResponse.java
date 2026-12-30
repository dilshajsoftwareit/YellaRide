package com.mobility.driverservice.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.enums.ConnectivityStatus;

public class AvailabilityResponse {

    private UUID driverId;
    private AvailabilityStatus availabilityStatus;
    private ConnectivityStatus connectivityStatus;
    private boolean online;
    private boolean dispatchEligible;
    private OffsetDateTime lastActiveAt;
    private OffsetDateTime lastHeartbeatAt;
    private OffsetDateTime updatedAt;

    public UUID getDriverId() {
        return driverId;
    }

    public void setDriverId(UUID driverId) {
        this.driverId = driverId;
    }

    public AvailabilityStatus getAvailabilityStatus() {
        return availabilityStatus;
    }

    public void setAvailabilityStatus(
            AvailabilityStatus availabilityStatus) {
        this.availabilityStatus = availabilityStatus;
    }

    public ConnectivityStatus getConnectivityStatus() {
        return connectivityStatus;
    }

    public void setConnectivityStatus(
            ConnectivityStatus connectivityStatus) {
        this.connectivityStatus = connectivityStatus;
    }

    @JsonProperty("isOnline")
    public boolean isOnline() {
        return online;
    }

    @JsonProperty("isOnline")
    public void setOnline(boolean online) {
        this.online = online;
    }

    public boolean isDispatchEligible() {
        return dispatchEligible;
    }

    public void setDispatchEligible(boolean dispatchEligible) {
        this.dispatchEligible = dispatchEligible;
    }

    public OffsetDateTime getLastActiveAt() {
        return lastActiveAt;
    }

    public void setLastActiveAt(OffsetDateTime lastActiveAt) {
        this.lastActiveAt = lastActiveAt;
    }

    public OffsetDateTime getLastHeartbeatAt() {
        return lastHeartbeatAt;
    }

    public void setLastHeartbeatAt(OffsetDateTime lastHeartbeatAt) {
        this.lastHeartbeatAt = lastHeartbeatAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(OffsetDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
