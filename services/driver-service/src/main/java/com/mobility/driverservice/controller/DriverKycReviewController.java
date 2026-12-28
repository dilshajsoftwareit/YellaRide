package com.mobility.driverservice.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverKycReviewDecisionRequest;
import com.mobility.driverservice.dto.DriverKycReviewResponse;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.service.DriverDocumentService;
import com.mobility.driverservice.service.DriverDocumentService.DocumentFile;
import com.mobility.driverservice.service.DriverKycReviewService;
import com.mobility.driverservice.service.DriverSelfieService;
import com.mobility.driverservice.service.DriverSelfieService.SelfieFile;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/driver/admin/kyc")
public class DriverKycReviewController {

    private final DriverKycReviewService reviewService;
    private final DriverDocumentService documentService;
    private final DriverSelfieService selfieService;

    public DriverKycReviewController(
            DriverKycReviewService reviewService,
            DriverDocumentService documentService,
            DriverSelfieService selfieService) {

        this.reviewService = reviewService;
        this.documentService = documentService;
        this.selfieService = selfieService;
    }

    @GetMapping
    public ResponseEntity<List<DriverKycReviewResponse>> getPendingApplications() {
        return ResponseEntity.ok(reviewService.getPendingApplications());
    }

    @GetMapping("/{driverId}")
    public ResponseEntity<DriverKycReviewResponse> getApplication(
            @PathVariable UUID driverId) {

        return ResponseEntity.ok(reviewService.getApplication(driverId));
    }

    @PutMapping("/{driverId}/documents/{documentId}")
    public ResponseEntity<DriverKycReviewResponse> reviewDocument(
            @PathVariable UUID driverId,
            @PathVariable UUID documentId,
            @Valid @RequestBody DriverKycReviewDecisionRequest request) {

        return ResponseEntity.ok(
                reviewService.reviewDocument(driverId, documentId, request));
    }

    @PutMapping("/{driverId}/decision")
    public ResponseEntity<DriverKycReviewResponse> decideApplication(
            @PathVariable UUID driverId,
            @Valid @RequestBody DriverKycReviewDecisionRequest request) {

        return ResponseEntity.ok(
                reviewService.decideApplication(driverId, request));
    }

    /**
     * Retrieves a driver's uploaded KYC document for Admin verification.
     */
    @GetMapping("/{driverId}/documents/{type}/file")
    public ResponseEntity<byte[]> getDocumentFile(
            @PathVariable UUID driverId,
            @PathVariable String type) {

        DriverDocumentType documentType;

        try {
            documentType = DriverDocumentType.fromValue(type);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid document type.");
        }

        DocumentFile documentFile = documentService.getDocumentFile(
                driverId,
                documentType);

        MediaType mediaType = validateDocumentContentType(
                documentFile.contentType());

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentDisposition(
                ContentDisposition.inline()
                        .filename(documentFile.originalFileName() == null
                                ? "driver-document"
                                : documentFile.originalFileName())
                        .build());
        headers.setCacheControl(CacheControl.noStore());
        headers.set("X-Content-Type-Options", "nosniff");

        return new ResponseEntity<>(
                documentFile.content(),
                headers,
                HttpStatus.OK);
    }

    /**
     * Retrieves a driver's uploaded selfie for Admin KYC verification.
     */
    @GetMapping(
            value = "/{driverId}/selfie/file",
            produces = {
                    MediaType.IMAGE_JPEG_VALUE,
                    MediaType.IMAGE_PNG_VALUE
            })
    public ResponseEntity<byte[]> getSelfieFile(
            @PathVariable UUID driverId) {

        SelfieFile selfieFile =
                selfieService.getSelfieFileByDriverId(driverId);

        MediaType mediaType;

        try {
            mediaType = MediaType.parseMediaType(
                    selfieFile.contentType());

        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Invalid stored selfie content type.");
        }

        if (!MediaType.IMAGE_JPEG.equals(mediaType)
                && !MediaType.IMAGE_PNG.equals(mediaType)) {

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Invalid stored selfie content type.");
        }

        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(selfieFile.content());
    }

    private MediaType validateDocumentContentType(String contentType) {

        MediaType mediaType;

        try {
            mediaType = MediaType.parseMediaType(contentType);

        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Invalid stored document content type.");
        }

        if (!MediaType.APPLICATION_PDF.equals(mediaType)
                && !MediaType.IMAGE_JPEG.equals(mediaType)
                && !MediaType.IMAGE_PNG.equals(mediaType)) {

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Invalid stored document content type.");
        }

        return mediaType;
    }
}
