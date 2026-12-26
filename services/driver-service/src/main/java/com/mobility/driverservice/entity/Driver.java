package com.mobility.driverservice.entity;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "drivers")
public class Driver {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(name = "license_number", unique = true, length = 50)
    private String licenseNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "driver_status", nullable = false, length = 20)
    private DriverStatus driverStatus = DriverStatus.INACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @Column(name = "training_completed", nullable = false)
    private boolean trainingCompleted = false;

    @Column(name = "training_completed_at")
    private OffsetDateTime trainingCompletedAt;

    @Column(name = "last_kyc_rejection_reason", length = 500)
    private String lastKycRejectionReason;

    @Column(name = "last_kyc_rejected_at")
    private OffsetDateTime lastKycRejectedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getLicenseNumber() {
        return licenseNumber;
    }

    public void setLicenseNumber(String licenseNumber) {
        this.licenseNumber = licenseNumber;
    }

    public DriverStatus getDriverStatus() {
        return driverStatus;
    }

    public void setDriverStatus(DriverStatus driverStatus) {
        this.driverStatus = driverStatus;
    }

    public VerificationStatus getVerificationStatus() {
        return verificationStatus;
    }

    public void setVerificationStatus(VerificationStatus verificationStatus) {
        this.verificationStatus = verificationStatus;
    }

    public boolean isTrainingCompleted() {
        return trainingCompleted;
    }

    public void setTrainingCompleted(boolean trainingCompleted) {
        this.trainingCompleted = trainingCompleted;
    }

    public OffsetDateTime getTrainingCompletedAt() {
        return trainingCompletedAt;
    }

    public void setTrainingCompletedAt(OffsetDateTime trainingCompletedAt) {
        this.trainingCompletedAt = trainingCompletedAt;
    }

    public String getLastKycRejectionReason() {
        return lastKycRejectionReason;
    }

    public void setLastKycRejectionReason(String lastKycRejectionReason) {
        this.lastKycRejectionReason = lastKycRejectionReason;
    }

    public OffsetDateTime getLastKycRejectedAt() {
        return lastKycRejectedAt;
    }

    public void setLastKycRejectedAt(OffsetDateTime lastKycRejectedAt) {
        this.lastKycRejectedAt = lastKycRejectedAt;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}