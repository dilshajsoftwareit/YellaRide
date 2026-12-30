package com.mobility.vehicleservice.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonProperty;

public class KycVehicleResponse {

    @JsonProperty("driver_id")
    private UUID driverId;

    private String type;

    @JsonProperty("reg_no")
    private String regNo;

    private String make;
    private String model;
    private Integer year;
    private String fuel;
    private String colour;
    private String ownership;

    @JsonProperty("owner_mobile")
    private String ownerMobile;

    @JsonProperty("owner_consent_verified")
    private boolean ownerConsentVerified;

    @JsonProperty("declaration_accepted_at")
    private OffsetDateTime declarationAcceptedAt;

    public static KycVehicleResponse from(VehicleResponse source) {

        KycVehicleResponse response = new KycVehicleResponse();

        response.driverId = source.getDriverId();

        response.type = source.getType() == null
                ? null
                : source.getType().name().toLowerCase();

        response.regNo = source.getRegistrationNumber();
        response.make = source.getMake();
        response.model = source.getModel();
        response.year = source.getYear();

        response.fuel = toAppFuel(source.getFuel() == null
                ? null
                : source.getFuel().name());

        response.colour = source.getColour();

        response.ownership = source.getOwnership() == null
                ? null
                : source.getOwnership().name();

        response.ownerMobile = source.getOwnerMobile();
        response.ownerConsentVerified =
                source.isOwnerConsentVerified();

        response.declarationAcceptedAt =
                source.getDeclarationAcceptedAt();

        return response;
    }

    private static String toAppFuel(String value) {
        if (value == null) {
            return null;
        }

        return switch (value) {
            case "PETROL" -> "Petrol";
            case "DIESEL" -> "Diesel";
            case "CNG" -> "CNG";
            case "ELECTRIC" -> "Electric";
            case "HYBRID" -> "Hybrid";
            case "OTHER" -> "Other";
            default -> value;
        };
    }

    public UUID getDriverId() { return driverId; }
    public String getType() { return type; }
    public String getRegNo() { return regNo; }
    public String getMake() { return make; }
    public String getModel() { return model; }
    public Integer getYear() { return year; }
    public String getFuel() { return fuel; }
    public String getColour() { return colour; }
    public String getOwnership() { return ownership; }
    public String getOwnerMobile() { return ownerMobile; }

    public boolean isOwnerConsentVerified() {
        return ownerConsentVerified;
    }

    public OffsetDateTime getDeclarationAcceptedAt() {
        return declarationAcceptedAt;
    }
}
