
package com.mobility.driverservice.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverKycResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.repository.DriverDocumentRepository;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.repository.DriverSelfieRepository;

@Service
public class DriverKycService {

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

    private final DriverRepository driverRepository;
    private final DriverDocumentRepository documentRepository;
    private final DriverSelfieRepository selfieRepository;

    public DriverKycService(
            DriverRepository driverRepository,
            DriverDocumentRepository documentRepository,
            DriverSelfieRepository selfieRepository) {

        this.driverRepository = driverRepository;
        this.documentRepository = documentRepository;
        this.selfieRepository = selfieRepository;
    }

    /**
     * Retrieves the current KYC status for an authenticated driver.
     */
    @Transactional(readOnly = true)
    public DriverKycResponse getKycStatus(UUID userId) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User ID is required."
            );
        }

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."
                ));

        String status;

        switch (driver.getVerificationStatus()) {

            case PENDING:
                status = "IN_PROGRESS";
                break;

            case UNDER_REVIEW:
                status = "PENDING_REVIEW";
                break;

            case APPROVED:
                status = "APPROVED";
                break;

            case REJECTED:
                status = "REJECTED";
                break;

            default:
                throw new ResponseStatusException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "Unsupported KYC verification status."
                );
        }

        return new DriverKycResponse(status);
    }

    /**
     * Submits the authenticated driver's KYC application for review.
     */
    @Transactional
    public DriverKycResponse submitKyc(UUID userId) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User ID is required."
            );
        }

        Driver existingDriver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."
                ));

        Driver driver = driverRepository
                .findByIdForUpdate(existingDriver.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."
                ));

        if (driver.getVerificationStatus() == VerificationStatus.APPROVED) {
            return new DriverKycResponse("APPROVED");
        }

        if (driver.getVerificationStatus()
                == VerificationStatus.UNDER_REVIEW) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Your KYC application is already under review."
            );
        }

        List<DriverDocument> documents =
                documentRepository.findAllByDriverId(driver.getId());

        LocalDate today = LocalDate.now();

        Set<DriverDocumentType> uploadedEligibleTypes =
                documents.stream()
                        .filter(this::hasStorageKey)
                        .filter(this::isEligibleForSubmission)
                        .filter(document -> !isExpired(document, today))
                        .map(DriverDocument::getDocumentType)
                        .collect(Collectors.toSet());

        Set<DriverDocumentType> missingMandatory =
                MANDATORY_DOCUMENTS.stream()
                        .filter(type -> !uploadedEligibleTypes.contains(type))
                        .collect(Collectors.toSet());

        if (!missingMandatory.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Upload valid Driving Licence and Vehicle RC documents before submitting KYC. Missing or invalid: "
                            + missingMandatory
            );
        }

        boolean hasEligibleIdentityProof =
                IDENTITY_DOCUMENTS.stream()
                        .anyMatch(uploadedEligibleTypes::contains);

        if (!hasEligibleIdentityProof) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Upload at least one valid identity proof: Aadhaar Card or PAN Card."
            );
        }

        if (!selfieRepository.existsByDriverId(driver.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Upload your selfie before submitting KYC."
            );
        }

        driver.setVerificationStatus(VerificationStatus.UNDER_REVIEW);

        driverRepository.save(driver);

        return new DriverKycResponse("PENDING_REVIEW");
    }

    private boolean hasStorageKey(DriverDocument document) {
        return document.getStorageKey() != null
                && !document.getStorageKey().isBlank();
    }

    private boolean isEligibleForSubmission(DriverDocument document) {
        return document.getStatus() == DriverDocumentStatus.UPLOADED
                || document.getStatus() == DriverDocumentStatus.APPROVED;
    }

    private boolean isExpired(
            DriverDocument document,
            LocalDate today) {

        return document.getExpiryDate() != null
                && document.getExpiryDate().isBefore(today);
    }
}
