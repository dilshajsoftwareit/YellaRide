
package com.mobility.vehicleservice.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.mobility.vehicleservice.enums.OwnershipConsentStatus;

public class VehicleOwnershipConsentResponse {

    private UUID id;
    private UUID vehicleId;
    private UUID driverId;
    private String ownerMobile;
    private OwnershipConsentStatus consentStatus;
    private OffsetDateTime otpExpiresAt;
    private OffsetDateTime verifiedAt;
    private String rejectionReason;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getVehicleId() {
        return vehicleId;
    }

    public void setVehicleId(UUID vehicleId) {
        this.vehicleId = vehicleId;
    }

    public UUID getDriverId() {
        return driverId;
    }

    public void setDriverId(UUID driverId) {
        this.driverId = driverId;
    }

    public String getOwnerMobile() {
        if (ownerMobile == null || ownerMobile.isBlank()) {
            return null;
        }

        String normalizedMobile = ownerMobile.trim();

        if (normalizedMobile.length() <= 4) {
            return "****";
        }

        return "******" +
                normalizedMobile.substring(normalizedMobile.length() - 4);
    }

    public void setOwnerMobile(String ownerMobile) {
        this.ownerMobile = ownerMobile;
    }

    public OwnershipConsentStatus getConsentStatus() {
        return consentStatus;
    }

    public void setConsentStatus(OwnershipConsentStatus consentStatus) {
        this.consentStatus = consentStatus;
    }

    public OffsetDateTime getOtpExpiresAt() {
        return otpExpiresAt;
    }

    public void setOtpExpiresAt(OffsetDateTime otpExpiresAt) {
        this.otpExpiresAt = otpExpiresAt;
    }

    public OffsetDateTime getVerifiedAt() {
        return verifiedAt;
    }

    public void setVerifiedAt(OffsetDateTime verifiedAt) {
        this.verifiedAt = verifiedAt;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(OffsetDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
