package com.mobility.vehicleservice.service;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.vehicleservice.dto.KycStatusResponse;
import com.mobility.vehicleservice.dto.KycVehicleResponse;
import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.dto.VehicleResponse;
import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.enums.VehicleStatus;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.mapper.VehicleDocumentMapper;
import com.mobility.vehicleservice.mapper.VehicleMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;

@Service
@Transactional
public class KycSubmissionService {

    private final VehicleRepository vehicleRepository;
    private final VehicleDocumentRepository documentRepository;
    private final AuthenticatedDriverProvider authenticatedDriverProvider;
    private final VehicleMapper vehicleMapper;
    private final VehicleDocumentMapper documentMapper;

    public KycSubmissionService(
            VehicleRepository vehicleRepository,
            VehicleDocumentRepository documentRepository,
            AuthenticatedDriverProvider authenticatedDriverProvider,
            VehicleMapper vehicleMapper,
            VehicleDocumentMapper documentMapper) {

        this.vehicleRepository = vehicleRepository;
        this.documentRepository = documentRepository;
        this.authenticatedDriverProvider = authenticatedDriverProvider;
        this.vehicleMapper = vehicleMapper;
        this.documentMapper = documentMapper;
    }

    /**
     * Submits the authenticated driver's vehicle KYC for manual Admin review.
     * This method does not automatically verify or approve documents.
     */
    public KycStatusResponse submitKyc() {

        UUID driverId = authenticatedDriverProvider.requireDriverId();

        Vehicle vehicle = vehicleRepository
                .findFirstByDriverIdOrderByCreatedAtDesc(driverId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Register a vehicle before submitting KYC."));

        if (vehicle.getStatus() != VehicleStatus.PENDING
                && vehicle.getStatus() != VehicleStatus.UNDER_REVIEW) {
            throw new IllegalStateException(
                    "KYC submission is not allowed for vehicle status: "
                            + vehicle.getStatus());
        }

        List<VehicleDocument> documents =
                documentRepository.findAllByVehicleId(vehicle.getId());

        validateRequiredIdentityDocument(documents);

        requireUsableDocument(
                documents,
                DocumentType.DRIVING_LICENCE,
                "Driving Licence");

        requireUsableDocument(
                documents,
                DocumentType.REGISTRATION_CERTIFICATE,
                "Registration Certificate");

        requireUsableDocument(
                documents,
                DocumentType.VEHICLE_PHOTO,
                "At least one vehicle photo");

        if (vehicle.getStatus() == VehicleStatus.PENDING) {
            vehicle.setStatus(VehicleStatus.UNDER_REVIEW);
            vehicle = vehicleRepository.save(vehicle);
        }

        VehicleResponse vehicleResponse =
                vehicleMapper.toResponse(vehicle);

        List<VehicleDocumentResponse> documentResponses =
                documents.stream()
                        .map(documentMapper::toResponse)
                        .toList();

        return new KycStatusResponse(
                vehicle.getId(),
                vehicle.getStatus(),
                vehicle.isOwnerConsentVerified(),
                KycVehicleResponse.from(vehicleResponse),
                documentResponses);
    }

    /**
     * Aadhaar and PAN are alternatives. At least one must be submitted
     * in a usable review status.
     */
    private void validateRequiredIdentityDocument(
            List<VehicleDocument> documents) {

        boolean hasUsableAadhaar = hasUsableDocument(
                documents, DocumentType.AADHAAR);

        boolean hasUsablePan = hasUsableDocument(
                documents, DocumentType.PAN);

        if (!hasUsableAadhaar && !hasUsablePan) {
            throw new IllegalStateException(
                    "Submit at least one usable Aadhaar or PAN document. "
                            + "Rejected, expired or resubmission-required "
                            + "documents must be resolved first.");
        }
    }

    private void requireUsableDocument(
            List<VehicleDocument> documents,
            DocumentType documentType,
            String displayName) {

        if (!hasUsableDocument(documents, documentType)) {
            throw new IllegalStateException(
                    displayName
                            + " must be submitted and must not be rejected, "
                            + "expired or awaiting resubmission.");
        }
    }

    private boolean hasUsableDocument(
            List<VehicleDocument> documents,
            DocumentType documentType) {

        return documents.stream()
                .filter(document ->
                        document.getDocumentType() == documentType)
                .anyMatch(this::isUsableForSubmission);
    }

    /**
     * Pending, under-review and verified documents are acceptable for
     * submission. Admin remains responsible for the actual review decision.
     */
    private boolean isUsableForSubmission(VehicleDocument document) {

        DocumentVerificationStatus status =
                document.getVerificationStatus();

        return status == DocumentVerificationStatus.PENDING
                || status == DocumentVerificationStatus.UNDER_REVIEW
                || status == DocumentVerificationStatus.VERIFIED;
    }
}
