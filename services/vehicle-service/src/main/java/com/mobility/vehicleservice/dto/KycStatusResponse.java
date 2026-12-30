package com.mobility.vehicleservice.dto;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.mobility.vehicleservice.enums.VehicleStatus;

public class KycStatusResponse {

    @JsonProperty("vehicle_id")
    private UUID vehicleId;

    @JsonProperty("vehicle_status")
    private VehicleStatus vehicleStatus;

    @JsonProperty("owner_consent_verified")
    private boolean ownerConsentVerified;

    private KycVehicleResponse vehicle;

    private List<VehicleDocumentResponse> documents;

    public KycStatusResponse(
            UUID vehicleId,
            VehicleStatus vehicleStatus,
            boolean ownerConsentVerified,
            KycVehicleResponse vehicle,
            List<VehicleDocumentResponse> documents) {
        this.vehicleId = vehicleId;
        this.vehicleStatus = vehicleStatus;
        this.ownerConsentVerified = ownerConsentVerified;
        this.vehicle = vehicle;
        this.documents = documents;
    }

    public UUID getVehicleId() {
        return vehicleId;
    }

    public VehicleStatus getVehicleStatus() {
        return vehicleStatus;
    }

    public boolean isOwnerConsentVerified() {
        return ownerConsentVerified;
    }

    public KycVehicleResponse getVehicle() {
        return vehicle;
    }

    public List<VehicleDocumentResponse> getDocuments() {
        return documents;
    }
}
