package com.mobility.vehicleservice.dto;

import java.time.OffsetDateTime;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.mobility.vehicleservice.enums.FuelType;
import com.mobility.vehicleservice.enums.OwnershipType;
import com.mobility.vehicleservice.enums.VehicleType;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class VehicleRequest {

    @NotNull(message = "Vehicle type is required")
    private VehicleType type;

    @NotBlank(message = "Registration number is required")
    @Pattern(
        regexp = "^[A-Za-z0-9 -]{4,20}$",
        message = "Registration number must be 4-20 letters, numbers, spaces or hyphens"
    )
    @JsonProperty("reg_no")
    @JsonAlias({"registrationNumber", "registration_number"})
    private String registrationNumber;

    @Size(max = 80, message = "Make cannot exceed 80 characters")
    private String make;

    @Size(max = 80, message = "Model cannot exceed 80 characters")
    private String model;

    @Min(value = 1990, message = "Manufacturing year cannot be before 1990")
    @Max(value = 2100, message = "Manufacturing year cannot exceed 2100")
    private Integer year;

    @JsonProperty("fuel")
    @JsonAlias("fuelType")
    @NotNull(message = "Fuel type is required")
    private FuelType fuel;

    @JsonProperty("colour")
    @JsonAlias({"color"})
    @Size(max = 40, message = "Colour cannot exceed 40 characters")
    private String colour;

    @NotNull(message = "Ownership type is required")
    private OwnershipType ownership;

    @JsonProperty("owner_mobile")
    @JsonAlias("ownerMobile")
    @Pattern(
        regexp = "^[0-9]{10,15}$",
        message = "Owner mobile must contain 10-15 digits"
    )
    private String ownerMobile;

    @JsonProperty("declaration_accepted_at")
    @JsonAlias("declarationAcceptedAt")
    private OffsetDateTime declarationAcceptedAt;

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

    public OffsetDateTime getDeclarationAcceptedAt() {
        return declarationAcceptedAt;
    }

    public void setDeclarationAcceptedAt(
            OffsetDateTime declarationAcceptedAt) {
        this.declarationAcceptedAt = declarationAcceptedAt;
    }
}
