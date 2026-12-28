package com.mobility.driverservice.service;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverDocumentResponse;
import com.mobility.driverservice.dto.DriverKycReviewDecisionRequest;
import com.mobility.driverservice.dto.DriverKycReviewResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.entity.DriverPersonalDetails;
import com.mobility.driverservice.entity.DriverSelfie;
import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.mapper.DriverDocumentMapper;
import com.mobility.driverservice.repository.DriverDocumentRepository;
import com.mobility.driverservice.repository.DriverPersonalDetailsRepository;
import com.mobility.driverservice.repository.DriverSelfieRepository;
import com.mobility.driverservice.repository.DriverRepository;

@Service
@Transactional
public class DriverKycReviewService {

    private static final Set<DriverDocumentType> MANDATORY_DOCUMENTS =
            Set.of(
                    DriverDocumentType.LICENCE,
                    DriverDocumentType.RC
            );

    private static final Set<DriverDocumentType> IDENTITY_DOCUMENTS =
            Set.of(
                    DriverDocumentType.AADHAAR,
                    DriverDocumentType.PAN
            );

    private static final Set<DriverDocumentType> REVIEWABLE_DOCUMENTS =
            Set.of(
                    DriverDocumentType.LICENCE,
                    DriverDocumentType.RC,
                    DriverDocumentType.AADHAAR,
                    DriverDocumentType.PAN
            );

    private static final String EXPIRED_REASON =
            "Document has expired.";

    private static final String APPROVED_SELFIE_URI =
            "/api/v1/driver/selfie";

    private final DriverRepository driverRepository;
    private final DriverDocumentRepository documentRepository;
    private final DriverDocumentMapper documentMapper;
    private final DriverSelfieRepository selfieRepository;
    private final DriverPersonalDetailsRepository personalDetailsRepository;

    public DriverKycReviewService(
            DriverRepository driverRepository,
            DriverDocumentRepository documentRepository,
            DriverDocumentMapper documentMapper,
            DriverSelfieRepository selfieRepository,
            DriverPersonalDetailsRepository personalDetailsRepository) {

        this.driverRepository = driverRepository;
        this.documentRepository = documentRepository;
        this.documentMapper = documentMapper;
        this.selfieRepository = selfieRepository;
        this.personalDetailsRepository = personalDetailsRepository;
    }

    @Transactional(readOnly = true)
    public List<DriverKycReviewResponse> getPendingApplications() {

        return driverRepository
                .findAllByVerificationStatusOrderByCreatedAtAsc(
                        VerificationStatus.UNDER_REVIEW)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public DriverKycReviewResponse getApplication(UUID driverId) {
        return toResponse(getDriver(driverId));
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public DriverKycReviewResponse reviewDocument(
            UUID driverId,
            UUID documentId,
            DriverKycReviewDecisionRequest request) {

        validateRequest(request);

        Driver driver = getDriverForUpdate(driverId);
        requireUnderReview(driver);

        DriverDocument document = documentRepository.findById(documentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver document not found."));

        if (!driverId.equals(document.getDriverId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Document does not belong to this driver.");
        }

        if (!REVIEWABLE_DOCUMENTS.contains(document.getDocumentType())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported document type for KYC review.");
        }

        if (document.getStatus() == DriverDocumentStatus.EXPIRED
                || document.getStatus()
                        == DriverDocumentStatus.VERIFICATION_FAILED) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This document cannot be reviewed. The driver must upload a valid replacement.");
        }

        if (Boolean.TRUE.equals(request.getApproved())) {

            if (isExpired(document, LocalDate.now())) {

                document.setStatus(DriverDocumentStatus.EXPIRED);
                document.setRejectionReason(EXPIRED_REASON);

                documentRepository.save(document);

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Expired document cannot be approved.");
            }

            document.setStatus(DriverDocumentStatus.APPROVED);
            document.setRejectionReason(null);

        } else {

            document.setStatus(DriverDocumentStatus.REJECTED);
            document.setRejectionReason(
                    requireReason(request.getReason()));
        }

        documentRepository.save(document);

        return toResponse(driver);
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public DriverKycReviewResponse decideApplication(
            UUID driverId,
            DriverKycReviewDecisionRequest request) {

        validateRequest(request);

        Driver driver = getDriverForUpdate(driverId);
        requireUnderReview(driver);

        if (Boolean.FALSE.equals(request.getApproved())) {

            driver.setVerificationStatus(VerificationStatus.REJECTED);
            driver.setLastKycRejectionReason(
                    requireReason(request.getReason()));
            driver.setLastKycRejectedAt(OffsetDateTime.now());

            driverRepository.save(driver);

            return toResponse(driver);
        }

        List<DriverDocument> documents =
                documentRepository.findAllByDriverId(driverId);

        LocalDate today = LocalDate.now();

        List<DriverDocument> expiredDocuments = documents.stream()
                .filter(document ->
                        REVIEWABLE_DOCUMENTS.contains(
                                document.getDocumentType()))
                .filter(document -> isExpired(document, today))
                .filter(document ->
                        document.getStatus() != DriverDocumentStatus.EXPIRED)
                .toList();

        if (!expiredDocuments.isEmpty()) {

            for (DriverDocument document : expiredDocuments) {
                document.setStatus(DriverDocumentStatus.EXPIRED);
                document.setRejectionReason(EXPIRED_REASON);
            }

            documentRepository.saveAll(expiredDocuments);
        }

        Set<DriverDocumentType> approvedTypes = documents.stream()
                .filter(document ->
                        document.getStatus() == DriverDocumentStatus.APPROVED)
                .filter(document -> !isExpired(document, today))
                .map(DriverDocument::getDocumentType)
                .collect(Collectors.toSet());

        Set<DriverDocumentType> missingMandatory =
                MANDATORY_DOCUMENTS.stream()
                        .filter(type -> !approvedTypes.contains(type))
                        .collect(Collectors.toSet());

        boolean hasApprovedIdentityProof =
                IDENTITY_DOCUMENTS.stream()
                        .anyMatch(approvedTypes::contains);

        if (!missingMandatory.isEmpty() || !hasApprovedIdentityProof) {

            StringBuilder message = new StringBuilder(
                    "Cannot approve KYC. ");

            if (!missingMandatory.isEmpty()) {
                message.append(
                        "These mandatory documents are not approved: ")
                        .append(missingMandatory)
                        .append(". ");
            }

            if (!hasApprovedIdentityProof) {
                message.append(
                        "At least one identity proof (Aadhaar or PAN) must be approved.");
            }

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    message.toString().trim());
        }

        // The single live photo submitted for KYC is also the driver's
        // profile photo, but it becomes visible as the approved avatar only
        // after an Admin approves the complete KYC application.
        DriverSelfie approvedSelfie = selfieRepository
                .findByDriverId(driverId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Cannot approve KYC without an uploaded live photo."));

        DriverPersonalDetails personalDetails = personalDetailsRepository
                .findByDriver_Id(driverId)
                .orElseGet(() -> {
                    DriverPersonalDetails details = new DriverPersonalDetails();
                    details.setDriver(driver);
                    return details;
                });

        // Store only the authenticated application endpoint, never the
        // private storage key. The selfie itself is stored once.
        personalDetails.setAvatarUri(APPROVED_SELFIE_URI);
        personalDetailsRepository.save(personalDetails);

        driver.setVerificationStatus(VerificationStatus.APPROVED);

        activateIfEligible(driver);

        driverRepository.save(driver);

        return toResponse(driver);
    }

    private boolean isExpired(
            DriverDocument document,
            LocalDate today) {

        return document.getExpiryDate() != null
                && document.getExpiryDate().isBefore(today);
    }

    private void activateIfEligible(Driver driver) {

        boolean kycApproved =
                driver.getVerificationStatus() == VerificationStatus.APPROVED;

        boolean trainingCompleted = driver.isTrainingCompleted();

        boolean currentlyInactive =
                driver.getDriverStatus() == DriverStatus.INACTIVE;

        if (kycApproved && trainingCompleted && currentlyInactive) {
            driver.setDriverStatus(DriverStatus.ACTIVE);
        }
    }

    private Driver getDriver(UUID driverId) {

        if (driverId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Driver ID is required.");
        }

        return driverRepository.findById(driverId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."));
    }

    private Driver getDriverForUpdate(UUID driverId) {

        if (driverId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Driver ID is required.");
        }

        return driverRepository.findByIdForUpdate(driverId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."));
    }

    private void requireUnderReview(Driver driver) {

        if (driver.getVerificationStatus()
                != VerificationStatus.UNDER_REVIEW) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Driver KYC application is not currently under review.");
        }
    }

    private void validateRequest(
            DriverKycReviewDecisionRequest request) {

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Review decision is required.");
        }

        if (request.getApproved() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Approval decision is required.");
        }

        if (Boolean.FALSE.equals(request.getApproved())) {
            requireReason(request.getReason());
        }
    }

    private String requireReason(String reason) {

        if (reason == null || reason.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A rejection reason is required.");
        }

        String trimmed = reason.trim();

        if (trimmed.length() > 500) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rejection reason cannot exceed 500 characters.");
        }

        return trimmed;
    }

    private DriverKycReviewResponse toResponse(Driver driver) {

        List<DriverDocumentResponse> documents =
                documentRepository.findAllByDriverId(driver.getId())
                        .stream()
                        .map(documentMapper::toResponse)
                        .toList();

        return new DriverKycReviewResponse(
                driver.getId(),
                driver.getUserId(),
                driver.getLicenseNumber(),
                driver.getDriverStatus(),
                driver.getVerificationStatus(),
                driver.isTrainingCompleted(),
                driver.getCreatedAt(),
                documents,
                driver.getLastKycRejectionReason(),
                driver.getLastKycRejectedAt()
        );
    }
}
