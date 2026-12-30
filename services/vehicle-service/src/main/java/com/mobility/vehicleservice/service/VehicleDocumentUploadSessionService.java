package com.mobility.vehicleservice.service;

import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.entity.VehicleDocumentUploadSession;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.enums.UploadSessionStatus;
import com.mobility.vehicleservice.enums.VehiclePhotoAngle;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.mapper.VehicleDocumentMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleDocumentUploadSessionRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;
import com.mobility.vehicleservice.storage.S3VehicleDocumentStorageService;
import com.mobility.vehicleservice.storage.S3VehicleDocumentStorageService.PresignedUploadTarget;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator.ValidatedDocumentFile;

import software.amazon.awssdk.services.s3.model.HeadObjectResponse;

@Service
public class VehicleDocumentUploadSessionService {

    private static final long SESSION_TTL_SECONDS = 600;

    private final VehicleDocumentUploadSessionRepository sessionRepository;
    private final VehicleRepository vehicleRepository;
    private final VehicleDocumentRepository documentRepository;
    private final AuthenticatedDriverProvider authenticatedDriverProvider;
    private final S3VehicleDocumentStorageService storageService;
    private final VehicleDocumentFileValidator fileValidator;
    private final VehicleDocumentMapper documentMapper;

    public VehicleDocumentUploadSessionService(
            VehicleDocumentUploadSessionRepository sessionRepository,
            VehicleRepository vehicleRepository,
            VehicleDocumentRepository documentRepository,
            AuthenticatedDriverProvider authenticatedDriverProvider,
            S3VehicleDocumentStorageService storageService,
            VehicleDocumentFileValidator fileValidator,
            VehicleDocumentMapper documentMapper) {

        this.sessionRepository = sessionRepository;
        this.vehicleRepository = vehicleRepository;
        this.documentRepository = documentRepository;
        this.authenticatedDriverProvider = authenticatedDriverProvider;
        this.storageService = storageService;
        this.fileValidator = fileValidator;
        this.documentMapper = documentMapper;
    }

    @Transactional
    public UploadSessionCreatedResponse createSession(
            UUID vehicleId,
            DocumentType documentType,
            VehiclePhotoAngle photoAngle,
            String documentNumber,
            java.time.LocalDate issueDate,
            java.time.LocalDate expiryDate,
            String originalFileName,
            String contentType,
            long expectedFileSizeBytes) {

        UUID driverId = authenticatedDriverProvider.requireDriverId();

        if (vehicleId == null || documentType == null) {
            throw new IllegalArgumentException(
                    "Vehicle ID and document type are required.");
        }

        Vehicle vehicle = vehicleRepository.findById(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle not found: " + vehicleId));

        if (!driverId.equals(vehicle.getDriverId())) {
            throw new AccessDeniedException(
                    "You are not authorized to upload documents for this vehicle.");
        }

        validateUploadMetadata(
                documentType,
                photoAngle,
                documentNumber,
                issueDate,
                expiryDate,
                originalFileName,
                contentType,
                expectedFileSizeBytes);

        String normalizedNumber = normalizeDocumentNumber(documentNumber);

        if (normalizedNumber != null
                && documentRepository
                .existsByVehicleIdAndDocumentTypeAndDocumentNumber(
                        vehicleId, documentType, normalizedNumber)) {
            throw new IllegalArgumentException(
                    "This document number has already been submitted.");
        }

        String extension = extensionForContentType(contentType);

        PresignedUploadTarget target = storageService.createPresignedUpload(
                vehicleId,
                contentType,
                expectedFileSizeBytes,
                extension);

        OffsetDateTime expiresAt =
                OffsetDateTime.now().plusSeconds(SESSION_TTL_SECONDS);

        VehicleDocumentUploadSession session =
                new VehicleDocumentUploadSession();

        session.setDriverId(driverId);
        session.setVehicleId(vehicleId);
        session.setDocumentType(documentType);
        session.setPhotoAngle(photoAngle);
        session.setDocumentNumber(normalizedNumber);
        session.setIssueDate(issueDate);
        session.setExpiryDate(expiryDate);
        session.setStorageProvider(target.storageProvider());
        session.setStorageBucket(target.bucket());
        session.setStorageKey(target.objectKey());
        session.setContentType(contentType);
        session.setOriginalFileName(sanitizeFileName(originalFileName));
        session.setExpectedFileSizeBytes(expectedFileSizeBytes);
        session.setSessionStatus(UploadSessionStatus.PENDING);
        session.setExpiresAt(expiresAt);

        VehicleDocumentUploadSession saved =
                sessionRepository.saveAndFlush(session);

        return new UploadSessionCreatedResponse(
                saved.getId(),
                target.uploadUrl(),
                target.contentType(),
                target.expectedFileSizeBytes(),
                saved.getExpiresAt(),
                target.expiresInSeconds());
    }

    @Transactional(noRollbackFor = UploadSessionExpiredException.class)
    public VehicleDocumentResponse completeSession(UUID sessionId) {

        UUID driverId = authenticatedDriverProvider.requireDriverId();

        if (sessionId == null) {
            throw new IllegalArgumentException("Upload session ID is required.");
        }

        VehicleDocumentUploadSession session = sessionRepository
                .findByIdForUpdate(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Upload session not found: " + sessionId));

        if (!driverId.equals(session.getDriverId())) {
            throw new AccessDeniedException(
                    "You are not authorized to complete this upload session.");
        }

        if (session.getSessionStatus() != UploadSessionStatus.PENDING) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Upload session is no longer pending.");
        }

        if (!session.getExpiresAt().isAfter(OffsetDateTime.now())) {
            session.setSessionStatus(UploadSessionStatus.EXPIRED);
            sessionRepository.saveAndFlush(session);
            throw new UploadSessionExpiredException();
        }

        Vehicle vehicle = vehicleRepository.findById(session.getVehicleId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle not found: " + session.getVehicleId()));

        if (!driverId.equals(vehicle.getDriverId())) {
            throw new AccessDeniedException(
                    "Vehicle ownership does not match the upload session.");
        }

        if (session.getStorageBucket() == null
                || !session.getStorageBucket().equals(storageService.getBucket())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Upload storage configuration does not match the session.");
        }

        HeadObjectResponse head = storageService.inspect(
                session.getStorageKey());

        if (head.contentLength() == null
                || head.contentLength() != session.getExpectedFileSizeBytes()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file size does not match the upload session.");
        }

        if (!session.getContentType().equalsIgnoreCase(head.contentType())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file content type does not match the upload session.");
        }

        byte[] bytes = storageService.downloadBytes(session.getStorageKey());

        if (bytes.length != session.getExpectedFileSizeBytes()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file size validation failed.");
        }

        ValidatedDocumentFile validatedFile = fileValidator.validate(
                bytes, session.getOriginalFileName());

        if (!validatedFile.contentType().equalsIgnoreCase(
                session.getContentType())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Uploaded file signature does not match its declared content type.");
        }

        String normalizedNumber =
                normalizeDocumentNumber(session.getDocumentNumber());

        if (normalizedNumber != null
                && documentRepository
                .existsByVehicleIdAndDocumentTypeAndDocumentNumber(
                        session.getVehicleId(),
                        session.getDocumentType(),
                        normalizedNumber)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This document number has already been submitted.");
        }

        VehicleDocument document = new VehicleDocument();
        document.setVehicleId(session.getVehicleId());
        document.setDocumentType(session.getDocumentType());
        document.setPhotoAngle(session.getPhotoAngle());
        document.setDocumentNumber(normalizedNumber);
        document.setFileUrl(null);
        document.setStorageProvider(session.getStorageProvider());
        document.setStorageBucket(session.getStorageBucket());
        document.setStorageKey(session.getStorageKey());
        document.setContentType(validatedFile.contentType());
        document.setFileSizeBytes((long) validatedFile.sizeBytes());
        document.setOriginalFileName(validatedFile.originalFileName());
        document.setChecksumSha256(validatedFile.checksumSha256());
        document.setIssueDate(session.getIssueDate());
        document.setExpiryDate(session.getExpiryDate());

        // Upload completion is not document verification.
        // Only Admin can subsequently approve or reject the document.
        document.setVerificationStatus(DocumentVerificationStatus.PENDING);

        VehicleDocument savedDocument =
                documentRepository.saveAndFlush(document);

        session.setSessionStatus(UploadSessionStatus.COMPLETED);
        session.setUploadedAt(OffsetDateTime.now());
        session.setCompletedAt(OffsetDateTime.now());
        sessionRepository.saveAndFlush(session);

        return documentMapper.toResponse(savedDocument);
    }

    private void validateUploadMetadata(
            DocumentType documentType,
            VehiclePhotoAngle photoAngle,
            String documentNumber,
            java.time.LocalDate issueDate,
            java.time.LocalDate expiryDate,
            String originalFileName,
            String contentType,
            long expectedFileSizeBytes) {

        if (documentType == DocumentType.VEHICLE_PHOTO && photoAngle == null) {
            throw new IllegalArgumentException(
                    "Photo angle is required for vehicle photos.");
        }

        if (documentType != DocumentType.VEHICLE_PHOTO && photoAngle != null) {
            throw new IllegalArgumentException(
                    "Photo angle is only allowed for vehicle photos.");
        }

        if (documentNumber != null && documentNumber.trim().length() > 100) {
            throw new IllegalArgumentException(
                    "Document number cannot exceed 100 characters.");
        }

        if (issueDate != null && issueDate.isAfter(java.time.LocalDate.now())) {
            throw new IllegalArgumentException(
                    "Document issue date cannot be in the future.");
        }

        if (issueDate != null && expiryDate != null
                && !expiryDate.isAfter(issueDate)) {
            throw new IllegalArgumentException(
                    "Document expiry date must be after its issue date.");
        }

        if (!StringUtils.hasText(originalFileName)
                || originalFileName.length() > 255) {
            throw new IllegalArgumentException(
                    "A valid original file name is required.");
        }

        if (!StringUtils.hasText(contentType)
                || !(contentType.equalsIgnoreCase("application/pdf")
                || contentType.equalsIgnoreCase("image/jpeg")
                || contentType.equalsIgnoreCase("image/png"))) {
            throw new IllegalArgumentException(
                    "Only PDF, JPEG and PNG files are supported.");
        }

        if (documentType == DocumentType.VEHICLE_PHOTO
                && contentType.equalsIgnoreCase("application/pdf")) {
            throw new IllegalArgumentException(
                    "Vehicle photos must be JPEG or PNG images.");
        }

        if (expectedFileSizeBytes <= 0) {
            throw new IllegalArgumentException(
                    "Expected file size must be positive.");
        }
    }

    private String extensionForContentType(String contentType) {
        return switch (contentType.toLowerCase(Locale.ROOT)) {
            case "application/pdf" -> "pdf";
            case "image/jpeg" -> "jpg";
            case "image/png" -> "png";
            default -> throw new IllegalArgumentException(
                    "Unsupported document content type.");
        };
    }

    private String normalizeDocumentNumber(String documentNumber) {
        if (!StringUtils.hasText(documentNumber)) {
            return null;
        }
        return documentNumber.trim().toUpperCase(Locale.ROOT);
    }

    private String sanitizeFileName(String originalFileName) {
        String name = originalFileName.trim()
                .replaceAll("[\\p{Cntrl}/\\\\]", "_");

        int separator = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        if (separator >= 0) {
            name = name.substring(separator + 1);
        }

        if (!StringUtils.hasText(name)) {
            throw new IllegalArgumentException("Original file name is invalid.");
        }

        return name.length() > 255
                ? name.substring(name.length() - 255)
                : name;
    }

    public static final class UploadSessionExpiredException
            extends ResponseStatusException {

        private static final long serialVersionUID = 1L;

        public UploadSessionExpiredException() {
            super(
                    HttpStatus.GONE,
                    "Upload session has expired. Create a new upload session.");
        }
    }

    public record UploadSessionCreatedResponse(
            UUID sessionId,
            String uploadUrl,
            String contentType,
            long expectedFileSizeBytes,
            OffsetDateTime expiresAt,
            long expiresInSeconds) {
    }
}
