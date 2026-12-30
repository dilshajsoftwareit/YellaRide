package com.mobility.vehicleservice.mapper;

import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.mobility.vehicleservice.dto.VehicleRequest;
import com.mobility.vehicleservice.dto.VehicleResponse;
import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.enums.VehicleStatus;

@Component
public class VehicleMapper {

    public Vehicle toEntity(
            VehicleRequest request,
            UUID authenticatedDriverId) {

        if (authenticatedDriverId == null) {
            throw new IllegalArgumentException(
                    "Authenticated driver ID is required."
            );
        }

        Vehicle vehicle = new Vehicle();

        // Always use the authenticated JWT identity.
        vehicle.setDriverId(authenticatedDriverId);

        vehicle.setType(request.getType());

        vehicle.setRegistrationNumber(
                request.getRegistrationNumber()
                        .trim()
                        .toUpperCase(Locale.ROOT)
        );

        vehicle.setMake(request.getMake());
        vehicle.setModel(request.getModel());
        vehicle.setYear(request.getYear());
        vehicle.setFuel(request.getFuel());
        vehicle.setColour(request.getColour());
        vehicle.setOwnership(request.getOwnership());
        vehicle.setOwnerMobile(request.getOwnerMobile());

        // Record the server-side declaration acceptance time.
        if (request.getDeclarationAcceptedAt() != null) {
            vehicle.setDeclarationAcceptedAt(
                    OffsetDateTime.now()
            );
        } else {
            vehicle.setDeclarationAcceptedAt(null);
        }

        // Owner consent must be verified through OTP.
        vehicle.setOwnerConsentVerified(false);
        vehicle.setStatus(VehicleStatus.PENDING);

        return vehicle;
    }

    public VehicleResponse toResponse(Vehicle vehicle) {

        VehicleResponse response = new VehicleResponse();

        response.setId(vehicle.getId());
        response.setDriverId(vehicle.getDriverId());
        response.setType(vehicle.getType());
        response.setRegistrationNumber(vehicle.getRegistrationNumber());
        response.setMake(vehicle.getMake());
        response.setModel(vehicle.getModel());
        response.setYear(vehicle.getYear());
        response.setFuel(vehicle.getFuel());
        response.setColour(vehicle.getColour());
        response.setOwnership(vehicle.getOwnership());
        response.setOwnerMobile(vehicle.getOwnerMobile());
        response.setOwnerConsentVerified(
                vehicle.isOwnerConsentVerified()
        );
        response.setDeclarationAcceptedAt(
                vehicle.getDeclarationAcceptedAt()
        );
        response.setStatus(vehicle.getStatus());
        response.setCreatedAt(vehicle.getCreatedAt());
        response.setUpdatedAt(vehicle.getUpdatedAt());

        return response;
    }
}
