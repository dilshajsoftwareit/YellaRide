package com.mobility.vehicleservice.service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.vehicleservice.dto.VehicleVerificationRequest;
import com.mobility.vehicleservice.dto.VehicleVerificationResponse;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.entity.VehicleVerification;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.mapper.VehicleVerificationMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleVerificationRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;

@Service
@Transactional
public class VehicleVerificationService {

    private final VehicleVerificationRepository verificationRepository;
    private final VehicleDocumentRepository documentRepository;
    private final VehicleVerificationMapper verificationMapper;
    private final AuthenticatedDriverProvider authenticatedDriverProvider;

    public VehicleVerificationService(
            VehicleVerificationRepository verificationRepository,
            VehicleDocumentRepository documentRepository,
            VehicleVerificationMapper verificationMapper,
            AuthenticatedDriverProvider authenticatedDriverProvider) {

        this.verificationRepository = verificationRepository;
        this.documentRepository = documentRepository;
        this.verificationMapper = verificationMapper;
        this.authenticatedDriverProvider = authenticatedDriverProvider;
    }

    public VehicleVerificationResponse recordVerification(
            VehicleVerificationRequest request) {

        requireAdmin();
        UUID adminId = authenticatedDriverProvider.requireAdminId();
        validateRequest(request);

        UUID documentId = request.getDocumentId();

        VehicleDocument document = documentRepository
                .findByIdForUpdate(documentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle document not found: " + documentId));

        DocumentVerificationStatus currentStatus =
                document.getVerificationStatus();

        DocumentVerificationStatus newStatus =
                request.getVerificationStatus();

        validateStatusTransition(currentStatus, newStatus);

        OffsetDateTime decisionTime = OffsetDateTime.now();

        VehicleVerification verification =
                verificationMapper.toEntity(request);

        verification.setVerifiedBy(adminId);
        verification.setVerifiedAt(
                newStatus == DocumentVerificationStatus.VERIFIED
                        ? decisionTime
                        : null);

        document.setVerifiedBy(adminId);
        document.setVerificationStatus(newStatus);

        if (newStatus == DocumentVerificationStatus.VERIFIED) {
            document.setVerifiedAt(decisionTime);
            document.setRejectionReason(null);
        } else {
            document.setVerifiedAt(null);

            if (newStatus == DocumentVerificationStatus.REJECTED
                    || newStatus
                    == DocumentVerificationStatus.RESUBMISSION_REQUIRED) {

                document.setRejectionReason(
                        request.getVerificationMessage().trim());
            } else {
                document.setRejectionReason(null);
            }
        }

        documentRepository.save(document);

        VehicleVerification savedVerification =
                verificationRepository.save(verification);

        return verificationMapper.toResponse(savedVerification);
    }

    @Transactional(readOnly = true)
    public List<VehicleVerificationResponse> getVerificationHistory(
            UUID documentId) {

        requireAdmin();
        validateDocumentExists(documentId);

        return verificationRepository
                .findAllByDocumentIdOrderByCreatedAtDesc(documentId)
                .stream()
                .map(verificationMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public VehicleVerificationResponse getLatestVerification(
            UUID documentId) {

        requireAdmin();
        validateDocumentExists(documentId);

        VehicleVerification verification = verificationRepository
                .findFirstByDocumentIdOrderByCreatedAtDesc(documentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No verification record found for document: "
                                + documentId));

        return verificationMapper.toResponse(verification);
    }

    private void requireAdmin() {
        if (!authenticatedDriverProvider.isAdmin()) {
            throw new AccessDeniedException(
                    "Only Admin users can access vehicle verification "
                            + "records or make verification decisions.");
        }
    }

    private void validateRequest(VehicleVerificationRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Verification request cannot be null.");
        }

        if (request.getDocumentId() == null) {
            throw new IllegalArgumentException("Document ID is required.");
        }

        DocumentVerificationStatus status =
                request.getVerificationStatus();

        if (status == null) {
            throw new IllegalArgumentException(
                    "Verification status is required.");
        }

        if (status != DocumentVerificationStatus.UNDER_REVIEW
                && status != DocumentVerificationStatus.VERIFIED
                && status != DocumentVerificationStatus.REJECTED
                && status
                != DocumentVerificationStatus.RESUBMISSION_REQUIRED) {

            throw new IllegalArgumentException(
                    "Invalid verification decision: " + status);
        }

        String source = request.getVerificationSource();

        if (source == null || source.isBlank()) {
            throw new IllegalArgumentException(
                    "Verification source is required.");
        }

        if (source.trim().length() > 50) {
            throw new IllegalArgumentException(
                    "Verification source cannot exceed 50 characters.");
        }

        String providerReference = request.getProviderReference();

        if (providerReference != null
                && providerReference.trim().length() > 150) {
            throw new IllegalArgumentException(
                    "Provider reference cannot exceed 150 characters.");
        }

        String message = request.getVerificationMessage();

        if (message != null && message.length() > 1000) {
            throw new IllegalArgumentException(
                    "Verification message cannot exceed 1000 characters.");
        }

        if (status == DocumentVerificationStatus.REJECTED
                || status
                == DocumentVerificationStatus.RESUBMISSION_REQUIRED) {

            if (message == null || message.isBlank()) {
                throw new IllegalArgumentException(
                        "A verification reason is required for status: "
                                + status);
            }
        }
    }

    private void validateDocumentExists(UUID documentId) {

        if (documentId == null
                || !documentRepository.existsById(documentId)) {

            throw new ResourceNotFoundException(
                    "Vehicle document not found: " + documentId);
        }
    }

    private void validateStatusTransition(
            DocumentVerificationStatus currentStatus,
            DocumentVerificationStatus newStatus) {

        if (currentStatus == null) {
            throw new IllegalArgumentException(
                    "Current document verification status cannot be null.");
        }

        boolean allowed = switch (currentStatus) {

            case PENDING ->
                    newStatus == DocumentVerificationStatus.UNDER_REVIEW
                    || newStatus == DocumentVerificationStatus.REJECTED
                    || newStatus
                    == DocumentVerificationStatus.RESUBMISSION_REQUIRED;

            case UNDER_REVIEW ->
                    newStatus == DocumentVerificationStatus.VERIFIED
                    || newStatus == DocumentVerificationStatus.REJECTED
                    || newStatus
                    == DocumentVerificationStatus.RESUBMISSION_REQUIRED;

            case RESUBMISSION_REQUIRED,
                 VERIFIED,
                 REJECTED,
                 EXPIRED -> false;
        };

        if (!allowed) {
            throw new IllegalArgumentException(
                    "Invalid document verification transition from "
                            + currentStatus + " to " + newStatus);
        }
    }
}
