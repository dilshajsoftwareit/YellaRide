package com.mobility.vehicleservice.mapper;

import java.util.Objects;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.mobility.vehicleservice.dto.VehicleOwnershipConsentRequest;
import com.mobility.vehicleservice.dto.VehicleOwnershipConsentResponse;
import com.mobility.vehicleservice.entity.VehicleOwnershipConsent;

@Component
public class VehicleOwnershipConsentMapper {

    public VehicleOwnershipConsent toEntity(
            VehicleOwnershipConsentRequest request,
            UUID authenticatedDriverId) {

        Objects.requireNonNull(
                request,
                "Ownership consent request cannot be null."
        );

        Objects.requireNonNull(
                authenticatedDriverId,
                "Authenticated driver ID cannot be null."
        );

        VehicleOwnershipConsent consent =
                new VehicleOwnershipConsent();

        consent.setVehicleId(request.getVehicleId());
        consent.setDriverId(authenticatedDriverId);
        consent.setOwnerMobile(
                request.getOwnerMobile() != null
                        ? request.getOwnerMobile().trim()
                        : null
        );

        return consent;
    }

    public VehicleOwnershipConsentResponse toResponse(
            VehicleOwnershipConsent consent) {

        Objects.requireNonNull(
                consent,
                "Ownership consent entity cannot be null."
        );

        VehicleOwnershipConsentResponse response =
                new VehicleOwnershipConsentResponse();

        response.setId(consent.getId());
        response.setVehicleId(consent.getVehicleId());
        response.setDriverId(consent.getDriverId());
        response.setOwnerMobile(consent.getOwnerMobile());
        response.setConsentStatus(consent.getConsentStatus());
        response.setOtpExpiresAt(consent.getOtpExpiresAt());
        response.setVerifiedAt(consent.getVerifiedAt());
        response.setRejectionReason(consent.getRejectionReason());
        response.setCreatedAt(consent.getCreatedAt());
        response.setUpdatedAt(consent.getUpdatedAt());

        return response;
    }
}
