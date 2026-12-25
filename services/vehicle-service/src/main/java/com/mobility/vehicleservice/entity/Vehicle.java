
package com.mobility.vehicleservice.entity;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.hibernate.annotations.UuidGenerator;

import com.mobility.vehicleservice.enums.FuelType;
import com.mobility.vehicleservice.enums.OwnershipType;
import com.mobility.vehicleservice.enums.VehicleStatus;
import com.mobility.vehicleservice.enums.VehicleType;

import jakarta.persistence.*;

@Entity
@Table(
    name = "vehicles",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "vehicles_registration_number_key",
            columnNames = "registration_number"
        )
    },
    indexes = {
        @Index(
            name = "idx_vehicles_driver_id",
            columnList = "driver_id"
        )
    }
)
public class Vehicle {

    @Id
    @UuidGenerator
    @Column(nullable = false, updatable = false)
    private UUID id;

    @Column(name = "driver_id", nullable = false)
    private UUID driverId;

    @Enumerated(EnumType.STRING)
    @Column(name = "vehicle_type", nullable = false, length = 20)
    private VehicleType type;

    @Column(
        name = "registration_number",
        nullable = false,
        unique = true,
        length = 20
    )
    private String registrationNumber;

    @Column(length = 80)
    private String make;

    @Column(length = 80)
    private String model;

    @Column(name = "manufacturing_year")
    private Integer year;

    @Enumerated(EnumType.STRING)
    @Column(name = "fuel_type", length = 20)
    private FuelType fuel;

    @Column(length = 40)
    private String colour;

    @Enumerated(EnumType.STRING)
    @Column(name = "ownership_type", nullable = false, length = 20)
    private OwnershipType ownership;

    @Column(name = "owner_mobile", length = 15)
    private String ownerMobile;

    @Column(name = "owner_consent_verified", nullable = false)
    private boolean ownerConsentVerified = false;

    @Column(name = "declaration_accepted_at")
    private OffsetDateTime declarationAcceptedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private VehicleStatus status = VehicleStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now();

        createdAt = now;
        updatedAt = now;

        if (status == null) {
            status = VehicleStatus.PENDING;
        }

        if (registrationNumber != null) {
            registrationNumber =
                registrationNumber.trim().toUpperCase();
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = OffsetDateTime.now();

        if (registrationNumber != null) {
            registrationNumber =
                registrationNumber.trim().toUpperCase();
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getDriverId() {
        return driverId;
    }

    public void setDriverId(UUID driverId) {
        this.driverId = driverId;
    }

    public VehicleType getType() {
        return type;
    }

    public void setType(VehicleType type) {
        this.type = type;
    }

    public String getRegistrationNumber() {
        return registrationNumber;
    }

    public void setRegistrationNumber(String registrationNumber) {
        this.registrationNumber = registrationNumber;
    }

    public String getMake() {
        return make;
    }

    public void setMake(String make) {
        this.make = make;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public Integer getYear() {
        return year;
    }

    public void setYear(Integer year) {
        this.year = year;
    }

    public FuelType getFuel() {
        return fuel;
    }

    public void setFuel(FuelType fuel) {
        this.fuel = fuel;
    }

    public String getColour() {
        return colour;
    }

    public void setColour(String colour) {
        this.colour = colour;
    }

    public OwnershipType getOwnership() {
        return ownership;
    }

    public void setOwnership(OwnershipType ownership) {
        this.ownership = ownership;
    }

    public String getOwnerMobile() {
        return ownerMobile;
    }

    public void setOwnerMobile(String ownerMobile) {
        this.ownerMobile = ownerMobile;
    }

    public boolean isOwnerConsentVerified() {
        return ownerConsentVerified;
    }

    public void setOwnerConsentVerified(boolean ownerConsentVerified) {
        this.ownerConsentVerified = ownerConsentVerified;
    }

    public OffsetDateTime getDeclarationAcceptedAt() {
        return declarationAcceptedAt;
    }

    public void setDeclarationAcceptedAt(
            OffsetDateTime declarationAcceptedAt) {
        this.declarationAcceptedAt = declarationAcceptedAt;
    }

    public VehicleStatus getStatus() {
        return status;
    }

    public void setStatus(VehicleStatus status) {
        this.status = status;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
