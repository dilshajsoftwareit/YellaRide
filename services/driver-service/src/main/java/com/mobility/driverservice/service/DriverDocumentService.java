package com.mobility.driverservice.service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverDocumentRequest;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.repository.DriverDocumentRepository;
import com.mobility.driverservice.repository.DriverRepository;

@Service
public class DriverDocumentService {

    private static final Logger log =
            LoggerFactory.getLogger(DriverDocumentService.class);

    private final DriverDocumentRepository documentRepository;
    private final DriverRepository driverRepository;
    private final PrivateDocumentStorageService storageService;
    private final PayoutEncryptionService encryptionService;

    public DriverDocumentService(
            DriverDocumentRepository documentRepository,
            DriverRepository driverRepository,
            PrivateDocumentStorageService storageService,
            PayoutEncryptionService encryptionService) {

        this.documentRepository = documentRepository;
        this.driverRepository = driverRepository;
        this.storageService = storageService;
        this.encryptionService = encryptionService;
    }

    /**
     * Uploads or replaces a driver's document.
     *
     * Evidence can be changed only while KYC is PENDING or REJECTED.
     * The new file is deleted if the database transaction rolls back.
     * The previous file is deleted only after the transaction commits.
     */
    @Transactional
    public DriverDocument uploadDocument(
            UUID driverId,
            DriverDocumentRequest request) {

        if (driverId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Driver ID is required.");
        }

        ensureEvidenceCanBeChanged(driverId);

        if (request == null || request.getFile() == null
                || request.getFile().isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Document file is required.");
        }

        DriverDocumentType documentType;

        try {
            documentType = DriverDocumentType.fromValue(
                    request.getType());

        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid document type.");
        }

        DriverDocument document = documentRepository
                .findByDriverIdAndDocumentType(driverId, documentType)
                .orElseGet(DriverDocument::new);

        boolean replacingExisting = document.getId() != null;

        String oldStorageKey = replacingExisting
                ? document.getStorageKey()
                : null;

        PrivateDocumentStorageService.StoredDocument stored =
                storageService.store(request.getFile());

        try {
            document.setDriverId(driverId);
            document.setDocumentType(documentType);
            document.setStorageKey(stored.storageKey());
            document.setOriginalFileName(stored.originalFileName());
            document.setContentType(stored.contentType());

            if (request.getDocumentNumber() != null
                    && !request.getDocumentNumber().isBlank()) {

                document.setDocumentNumberEncrypted(
                        encryptionService.encrypt(
                                request.getDocumentNumber().trim()));

            } else {
                document.setDocumentNumberEncrypted(null);
            }

            document.setIssuingState(
                    request.getIssuingState() != null
                            && !request.getIssuingState().isBlank()
                            ? request.getIssuingState().trim()
                            : null);

            document.setExpiryDate(request.getExpiryDate());

            if (request.getExpiryDate() != null
                    && request.getExpiryDate().isBefore(LocalDate.now())) {

                document.setStatus(DriverDocumentStatus.EXPIRED);

            } else {
                document.setStatus(DriverDocumentStatus.UPLOADED);
            }

            document.setRejectionReason(null);

            DriverDocument saved = documentRepository.save(document);

            registerFileCleanup(
                    stored.storageKey(),
                    oldStorageKey);

            return saved;

        } catch (RuntimeException exception) {
            storageService.delete(stored.storageKey());
            throw exception;
        }
    }

    /**
     * Prevents evidence changes after KYC has entered review
     * or has already been approved.
     */
    private void ensureEvidenceCanBeChanged(UUID driverId) {

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."));

        VerificationStatus status = driver.getVerificationStatus();

        if (status != VerificationStatus.PENDING
                && status != VerificationStatus.REJECTED) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Documents cannot be changed while KYC is under review "
                            + "or already approved.");
        }
    }

    private void registerFileCleanup(
            String newStorageKey,
            String oldStorageKey) {

        if (!TransactionSynchronizationManager
                .isSynchronizationActive()) {

            throw new IllegalStateException(
                    "Database transaction synchronization is unavailable.");
        }

        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {

                    @Override
                    public void afterCommit() {

                        if (oldStorageKey != null
                                && !oldStorageKey.isBlank()) {

                            deleteSafely(oldStorageKey);
                        }
                    }

                    @Override
                    public void afterCompletion(int status) {

                        if (status != STATUS_COMMITTED) {
                            deleteSafely(newStorageKey);
                        }
                    }
                });
    }

    private void deleteSafely(String storageKey) {

        try {
            storageService.delete(storageKey);

        } catch (RuntimeException exception) {

            log.error(
                    "Unable to clean up driver document storage key: {}",
                    storageKey,
                    exception);
        }
    }

    @Transactional(readOnly = true)
    public List<DriverDocument> getDocuments(UUID driverId) {

        if (driverId == null) {
            throw new IllegalArgumentException("Driver ID is required.");
        }

        return documentRepository.findAllByDriverId(driverId);
    }

    @Transactional(readOnly = true)
    public DriverDocument getDocument(
            UUID driverId,
            DriverDocumentType documentType) {

        if (driverId == null || documentType == null) {
            throw new IllegalArgumentException(
                    "Driver ID and document type are required.");
        }

        return documentRepository
                .findByDriverIdAndDocumentType(driverId, documentType)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver document not found."));
    }

    @Transactional(readOnly = true)
    public DocumentFile getDocumentFile(
            UUID driverId,
            DriverDocumentType documentType) {

        DriverDocument document = getDocument(
                driverId,
                documentType);

        byte[] fileContent = storageService.read(
                document.getStorageKey());

        return new DocumentFile(
                fileContent,
                document.getContentType(),
                document.getOriginalFileName());
    }

    public record DocumentFile(
            byte[] content,
            String contentType,
            String originalFileName) {
    }
}