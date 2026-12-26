package com.mobility.driverservice.service;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverSelfieResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverSelfie;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.repository.DriverSelfieRepository;
import com.mobility.driverservice.service.PrivateDocumentStorageService.StoredDocument;

@Service
public class DriverSelfieService {

    private static final String SELFIE_URI =
            "/api/v1/driver/selfie";

    private final DriverRepository driverRepository;
    private final DriverSelfieRepository selfieRepository;
    private final PrivateDocumentStorageService storageService;

    public DriverSelfieService(
            DriverRepository driverRepository,
            DriverSelfieRepository selfieRepository,
            PrivateDocumentStorageService storageService) {

        this.driverRepository = driverRepository;
        this.selfieRepository = selfieRepository;
        this.storageService = storageService;
    }

    /**
     * Uploads or replaces a driver's selfie.
     * Selfie changes are allowed only while KYC is PENDING or REJECTED.
     */
    @Transactional
    public DriverSelfieResponse uploadSelfie(
            UUID userId,
            MultipartFile selfieFile) {

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver profile not found for user: " + userId));

        ensureEvidenceCanBeChanged(driver);

        if (selfieFile == null || selfieFile.isEmpty()) {
            throw new IllegalArgumentException(
                    "Selfie image is required.");
        }

        StoredDocument storedDocument =
                storageService.store(selfieFile);

        if (!"image/jpeg".equalsIgnoreCase(storedDocument.contentType())
                && !"image/png".equalsIgnoreCase(storedDocument.contentType())) {

            storageService.delete(storedDocument.storageKey());

            throw new IllegalArgumentException(
                    "Selfie must be a JPEG or PNG image.");
        }

        DriverSelfie existingSelfie = selfieRepository
                .findByDriverId(driver.getId())
                .orElse(null);

        String previousStorageKey = existingSelfie == null
                ? null
                : existingSelfie.getStorageKey();

        DriverSelfie selfie = existingSelfie == null
                ? new DriverSelfie()
                : existingSelfie;

        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            storageService.delete(storedDocument.storageKey());

            throw new IllegalStateException(
                    "Transaction synchronization is not active.");
        }

        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {

                    @Override
                    public void afterCompletion(int status) {

                        if (status == STATUS_COMMITTED) {

                            if (previousStorageKey != null
                                    && !previousStorageKey.equals(
                                            storedDocument.storageKey())) {

                                storageService.delete(previousStorageKey);
                            }

                        } else {
                            storageService.delete(
                                    storedDocument.storageKey());
                        }
                    }
                });

        selfie.setDriverId(driver.getId());
        selfie.setStorageKey(storedDocument.storageKey());
        selfie.setContentType(storedDocument.contentType());

        DriverSelfie saved = selfieRepository.save(selfie);

        return new DriverSelfieResponse(
                SELFIE_URI,
                saved.getCreatedAt());
    }

    private void ensureEvidenceCanBeChanged(Driver driver) {

        VerificationStatus status = driver.getVerificationStatus();

        if (status != VerificationStatus.PENDING
                && status != VerificationStatus.REJECTED) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Selfie cannot be changed while KYC is under review "
                            + "or already approved.");
        }
    }

    @Transactional(readOnly = true)
    public SelfieFile getSelfieFile(UUID userId) {

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver profile not found for user: " + userId));

        DriverSelfie selfie = selfieRepository
                .findByDriverId(driver.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver selfie not found."));

        byte[] content = storageService.read(
                selfie.getStorageKey());

        return new SelfieFile(
                content,
                selfie.getContentType());
    }

    public record SelfieFile(
            byte[] content,
            String contentType) {
    }
}