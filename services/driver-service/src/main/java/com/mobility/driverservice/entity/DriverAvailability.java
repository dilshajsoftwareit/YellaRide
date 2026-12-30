package com.mobility.driverservice.entity;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.enums.ConnectivityStatus;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "driver_availability")
public class DriverAvailability {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
        name = "driver_id",
        nullable = false,
        unique = true
    )
    private Driver driver;

    @Enumerated(EnumType.STRING)
    @Column(
        name = "availability_status",
        nullable = false,
        length = 20
    )
    private AvailabilityStatus availabilityStatus =
            AvailabilityStatus.OFFLINE;

    @Column(
        name = "online_preference",
        nullable = false
    )
    private boolean onlinePreference = false;

    @Enumerated(EnumType.STRING)
    @Column(
        name = "connectivity_status",
        nullable = false,
        length = 20
    )
    private ConnectivityStatus connectivityStatus =
            ConnectivityStatus.DISCONNECTED;

    @Column(name = "last_heartbeat_at")
    private OffsetDateTime lastHeartbeatAt;

    @Column(name = "last_active_at")
    private OffsetDateTime lastActiveAt;

    @Column(
        name = "created_at",
        nullable = false,
        updatable = false
    )
    private OffsetDateTime createdAt;

    @Column(
        name = "updated_at",
        nullable = false
    )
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

    public Driver getDriver() {
        return driver;
    }

    public void setDriver(Driver driver) {
        this.driver = driver;
    }

    public AvailabilityStatus getAvailabilityStatus() {
        return availabilityStatus;
    }

    public void setAvailabilityStatus(
            AvailabilityStatus availabilityStatus) {
        this.availabilityStatus = availabilityStatus;
    }

    public boolean isOnlinePreference() {
        return onlinePreference;
    }

    public void setOnlinePreference(boolean onlinePreference) {
        this.onlinePreference = onlinePreference;
    }

    public ConnectivityStatus getConnectivityStatus() {
        return connectivityStatus;
    }

    public void setConnectivityStatus(
            ConnectivityStatus connectivityStatus) {
        this.connectivityStatus = connectivityStatus;
    }

    public OffsetDateTime getLastHeartbeatAt() {
        return lastHeartbeatAt;
    }

    public void setLastHeartbeatAt(
            OffsetDateTime lastHeartbeatAt) {
        this.lastHeartbeatAt = lastHeartbeatAt;
    }

    public OffsetDateTime getLastActiveAt() {
        return lastActiveAt;
    }

    public void setLastActiveAt(OffsetDateTime lastActiveAt) {
        this.lastActiveAt = lastActiveAt;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
