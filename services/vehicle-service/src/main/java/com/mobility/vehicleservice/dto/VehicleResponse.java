
package com.mobility.vehicleservice.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.mobility.vehicleservice.enums.FuelType;
import com.mobility.vehicleservice.enums.OwnershipType;
import com.mobility.vehicleservice.enums.VehicleStatus;
import com.mobility.vehicleservice.enums.VehicleType;

public class VehicleResponse {

    private UUID id;
    private UUID driverId;

    private VehicleType type;
    private String registrationNumber;

    private String make;
    private String model;
    private Integer year;

    private FuelType fuel;
    private String colour;

    private OwnershipType ownership;
    private String ownerMobile;

    private boolean ownerConsentVerified;
    private OffsetDateTime declarationAcceptedAt;

    private VehicleStatus status;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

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

    public void setDeclarationAcceptedAt(OffsetDateTime declarationAcceptedAt) {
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
