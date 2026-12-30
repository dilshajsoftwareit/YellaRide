package com.mobility.vehicleservice.service;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.exception.VehicleDocumentAlreadyExistsException;
import com.mobility.vehicleservice.mapper.VehicleDocumentMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;
import com.mobility.vehicleservice.storage.S3VehicleDocumentStorageService;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator.ValidatedDocumentFile;

import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

@Service
@Transactional
public class VehicleDocumentService {

    private static final int MAX_DOCUMENT_NUMBER_LENGTH = 100;

    private final VehicleDocumentRepository documentRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleDocumentMapper documentMapper;
    private final AuthenticatedDriverProvider authenticatedDriverProvider;
    private final VehicleDocumentFileValidator fileValidator;
    private final S3VehicleDocumentStorageService storageService;

    public VehicleDocumentService(
            VehicleDocumentRepository documentRepository,
            VehicleRepository vehicleRepository,
            VehicleDocumentMapper documentMapper,
            AuthenticatedDriverProvider authenticatedDriverProvider,
            VehicleDocumentFileValidator fileValidator,
            S3VehicleDocumentStorageService storageService) {

        this.documentRepository = documentRepository;
        this.vehicleRepository = vehicleRepository;
        this.documentMapper = documentMapper;
        this.authenticatedDriverProvider = authenticatedDriverProvider;
        this.fileValidator = fileValidator;
        this.storageService = storageService;
    }

    public VehicleDocumentResponse submitDocument(
            UUID vehicleId,
            DocumentType documentType,
            String documentNumber,
            LocalDate issueDate,
            LocalDate expiryDate,
            MultipartFile file) {

        Vehicle vehicle = findVehicle(vehicleId);
        requireDriverVehicleAccess(vehicle);

        validateDocumentType(documentType);

        String normalizedNumber = normalizeDocumentNumber(documentNumber);
        validateDocumentNumber(normalizedNumber);
        validateDocumentDates(issueDate, expiryDate);

        if (normalizedNumber != null
                && documentRepository
                .existsByVehicleIdAndDocumentTypeAndDocumentNumber(
                        vehicleId, documentType, normalizedNumber)) {
            throw new VehicleDocumentAlreadyExistsException(
                    "This document has already been submitted for this vehicle.");
        }

        ValidatedDocumentFile validatedFile = fileValidator.validate(file);

        // Upload first so the database record is never saved without a
        // valid private-storage object key.
        S3VehicleDocumentStorageService.StoredDocumentObject stored =
                storageService.upload(vehicleId, validatedFile);

        // If the database transaction later rolls back, remove the
        // newly uploaded object.
        registerNewObjectRollbackCleanup(stored.objectKey());

        VehicleDocument document = new VehicleDocument();
        document.setVehicleId(vehicleId);
        document.setDocumentType(documentType);
        document.setDocumentNumber(normalizedNumber);
        document.setIssueDate(issueDate);
        document.setExpiryDate(expiryDate);
        document.setFileUrl(null);
        document.setVerificationStatus(DocumentVerificationStatus.PENDING);

        // Set all required storage metadata before the first database save.
        applyStorageMetadata(document, validatedFile, stored);

        VehicleDocument saved = documentRepository.saveAndFlush(document);

        return documentMapper.toResponse(saved);
    }

    public VehicleDocumentResponse resubmitDocument(
            UUID documentId,
            LocalDate issueDate,
            LocalDate expiryDate,
            MultipartFile file) {

        if (documentId == null) {
            throw new IllegalArgumentException("Document ID is required.");
        }

        VehicleDocument document = documentRepository
                .findByIdForUpdate(documentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle document not found: " + documentId));

        requireDriverDocumentAccess(document);

        if (document.getVerificationStatus()
                != DocumentVerificationStatus.RESUBMISSION_REQUIRED) {
            throw new IllegalArgumentException(
                    "Document can only be resubmitted when its status is RESUBMISSION_REQUIRED.");
        }

        validateDocumentDates(issueDate, expiryDate);

        ValidatedDocumentFile validatedFile = fileValidator.validate(file);

        String oldStorageKey = document.getStorageKey();

        S3VehicleDocumentStorageService.StoredDocumentObject stored =
                storageService.upload(document.getVehicleId(), validatedFile);

        registerResubmissionCleanup(stored.objectKey(), oldStorageKey);

        document.setFileUrl(null);
        document.setIssueDate(issueDate);
        document.setExpiryDate(expiryDate);
        document.setVerificationStatus(DocumentVerificationStatus.PENDING);
        document.setRejectionReason(null);
        document.setVerifiedAt(null);
        document.setVerifiedBy(null);

        applyStorageMetadata(document, validatedFile, stored);

        return documentMapper.toResponse(documentRepository.save(document));
    }

    @Transactional(readOnly = true)
    public DownloadedVehicleDocument downloadDocument(UUID documentId) {

        VehicleDocument document = findDocument(documentId);
        requireDocumentAccess(document);

        if (document.getStorageKey() == null
                || document.getStorageKey().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This is a legacy document and is not available through private storage.");
        }

        if (!storageService.getBucket().equals(document.getStorageBucket())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Document storage configuration does not match this record.");
        }

        try (ResponseInputStream<GetObjectResponse> input =
                     storageService.download(document.getStorageKey())) {

            byte[] content = input.readAllBytes();

            if (document.getFileSizeBytes() != null
                    && content.length != document.getFileSizeBytes()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Stored document integrity check failed.");
            }

            String expectedChecksum = document.getChecksumSha256();

            if (expectedChecksum == null || expectedChecksum.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Stored document integrity check failed.");
            }

            final String actualChecksum;

            try {
                actualChecksum = java.util.HexFormat.of().formatHex(
                        java.security.MessageDigest.getInstance("SHA-256")
                                .digest(content));
            } catch (java.security.NoSuchAlgorithmException exception) {
                throw new IllegalStateException(
                        "SHA-256 is not available.", exception);
            }

            boolean checksumMatches =
                    java.security.MessageDigest.isEqual(
                            expectedChecksum.toLowerCase(java.util.Locale.ROOT)
                                    .getBytes(java.nio.charset.StandardCharsets.US_ASCII),
                            actualChecksum.getBytes(
                                    java.nio.charset.StandardCharsets.US_ASCII));

            if (!checksumMatches) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Stored document integrity check failed.");
            }

            return new DownloadedVehicleDocument(
                    content,
                    document.getContentType(),
                    document.getOriginalFileName());

        } catch (IOException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to read the stored document.");
        }
    }

    @Transactional(readOnly = true)
    public VehicleDocumentResponse getDocumentById(UUID documentId) {
        VehicleDocument document = findDocument(documentId);
        requireDocumentAccess(document);
        return documentMapper.toResponse(document);
    }

    @Transactional(readOnly = true)
    public List<VehicleDocumentResponse> getDocumentsByVehicleId(
            UUID vehicleId) {

        Vehicle vehicle = findVehicle(vehicleId);
        requireVehicleAccess(vehicle);

        return documentRepository.findAllByVehicleId(vehicleId)
                .stream()
                .map(documentMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VehicleDocumentResponse> getDocumentsByStatus(
            DocumentVerificationStatus status) {

        requireAdmin();

        if (status == null) {
            throw new IllegalArgumentException(
                    "Document verification status cannot be null.");
        }

        return documentRepository.findAllByVerificationStatus(status)
                .stream()
                .map(documentMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VehicleDocumentResponse> getPendingDocuments() {

        requireAdmin();

        List<DocumentVerificationStatus> statuses = List.of(
                DocumentVerificationStatus.PENDING,
                DocumentVerificationStatus.UNDER_REVIEW,
                DocumentVerificationStatus.RESUBMISSION_REQUIRED);

        return documentRepository.findAllByVerificationStatusIn(statuses)
                .stream()
                .map(documentMapper::toResponse)
                .toList();
    }

    private void applyStorageMetadata(
            VehicleDocument document,
            ValidatedDocumentFile file,
            S3VehicleDocumentStorageService.StoredDocumentObject stored) {

        document.setStorageProvider(stored.storageProvider());
        document.setStorageBucket(stored.bucket());
        document.setStorageKey(stored.objectKey());
        document.setContentType(file.contentType());
        document.setFileSizeBytes((long) file.sizeBytes());
        document.setOriginalFileName(file.originalFileName());
        document.setChecksumSha256(file.checksumSha256());
    }

    private void registerNewObjectRollbackCleanup(String newKey) {

        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        if (status == STATUS_ROLLED_BACK) {
                            safelyDelete(newKey);
                        }
                    }
                });
    }

    private void registerResubmissionCleanup(
            String newKey,
            String oldKey) {

        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        if (status == STATUS_ROLLED_BACK) {
                            safelyDelete(newKey);
                        }
                    }

                    @Override
                    public void afterCommit() {
                        if (oldKey != null && !oldKey.isBlank()) {
                            safelyDelete(oldKey);
                        }
                    }
                });
    }

    private void safelyDelete(String key) {
        try {
            storageService.delete(key);
        } catch (RuntimeException ignored) {
            // Do not replace the original transaction outcome with a
            // cleanup exception. Failed cleanup should be monitored.
        }
    }

    private Vehicle findVehicle(UUID vehicleId) {

        if (vehicleId == null) {
            throw new IllegalArgumentException("Vehicle ID is required.");
        }

        return vehicleRepository.findById(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle not found with id: " + vehicleId));
    }

    private VehicleDocument findDocument(UUID documentId) {

        if (documentId == null) {
            throw new IllegalArgumentException("Document ID is required.");
        }

        return documentRepository.findById(documentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle document not found: " + documentId));
    }

    private void requireDriverVehicleAccess(Vehicle vehicle) {
        if (!authenticatedDriverProvider.isDriver()) {
            throw new AccessDeniedException(
                    "Only Driver users can upload or resubmit vehicle documents.");
        }

        UUID driverId = authenticatedDriverProvider.requireDriverId();

        if (vehicle.getDriverId() == null
                || !vehicle.getDriverId().equals(driverId)) {
            throw new AccessDeniedException(
                    "Only the owning Driver can upload or resubmit vehicle documents.");
        }
    }

    private void requireDriverDocumentAccess(VehicleDocument document) {
        requireDriverVehicleAccess(findVehicle(document.getVehicleId()));
    }

    private void requireVehicleAccess(Vehicle vehicle) {

        if (authenticatedDriverProvider.isAdminOrOperations()) {
            return;
        }

        UUID driverId = authenticatedDriverProvider.requireDriverId();

        if (vehicle.getDriverId() == null
                || !vehicle.getDriverId().equals(driverId)) {
            throw new AccessDeniedException(
                    "You are not authorized to access this vehicle.");
        }
    }

    private void requireDocumentAccess(VehicleDocument document) {

        if (authenticatedDriverProvider.isAdminOrOperations()) {
            return;
        }

        requireVehicleAccess(findVehicle(document.getVehicleId()));
    }

    private void requireAdmin() {
        if (!authenticatedDriverProvider.isAdmin()) {
            throw new AccessDeniedException(
                    "Only Admin users can review vehicle documents.");
        }
    }

    private void validateDocumentType(DocumentType documentType) {
        if (documentType == null) {
            throw new IllegalArgumentException(
                    "Document type is required.");
        }
    }

    private String normalizeDocumentNumber(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim().toUpperCase(Locale.ROOT);
    }

    private void validateDocumentNumber(String value) {
        if (value != null && value.length() > MAX_DOCUMENT_NUMBER_LENGTH) {
            throw new IllegalArgumentException(
                    "Document number cannot exceed 100 characters.");
        }
    }

    private void validateDocumentDates(
            LocalDate issueDate,
            LocalDate expiryDate) {

        if (issueDate != null && issueDate.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException(
                    "Document issue date cannot be in the future.");
        }

        if (issueDate != null
                && expiryDate != null
                && !expiryDate.isAfter(issueDate)) {
            throw new IllegalArgumentException(
                    "Document expiry date must be after its issue date.");
        }
    }

    public record DownloadedVehicleDocument(
            byte[] content,
            String contentType,
            String originalFileName) {
    }
}
