
package com.mobility.vehicleservice.mapper;

import org.springframework.stereotype.Component;

import com.mobility.vehicleservice.dto.VehicleVerificationRequest;
import com.mobility.vehicleservice.dto.VehicleVerificationResponse;
import com.mobility.vehicleservice.entity.VehicleVerification;

@Component
public class VehicleVerificationMapper {

    public VehicleVerification toEntity(VehicleVerificationRequest request) {

        VehicleVerification verification = new VehicleVerification();

        verification.setDocumentId(request.getDocumentId());

        verification.setVerificationStatus(request.getVerificationStatus());

        verification.setVerificationSource(
                request.getVerificationSource() != null
                        ? request.getVerificationSource().trim()
                        : null
        );

        verification.setProviderReference(
                request.getProviderReference() != null
                        ? request.getProviderReference().trim()
                        : null
        );

        verification.setVerificationMessage(
                request.getVerificationMessage() != null
                        ? request.getVerificationMessage().trim()
                        : null
        );

        return verification;
    }

    public VehicleVerificationResponse toResponse(
            VehicleVerification verification) {

        VehicleVerificationResponse response =
                new VehicleVerificationResponse();

        response.setId(verification.getId());

        response.setDocumentId(verification.getDocumentId());

        response.setVerificationStatus(
                verification.getVerificationStatus()
        );

        response.setVerificationSource(
                verification.getVerificationSource()
        );

        response.setProviderReference(
                verification.getProviderReference()
        );

        response.setVerificationMessage(
                verification.getVerificationMessage()
        );

        response.setVerifiedBy(verification.getVerifiedBy());

        response.setVerifiedAt(verification.getVerifiedAt());

        response.setCreatedAt(verification.getCreatedAt());

        return response;
    }
}
