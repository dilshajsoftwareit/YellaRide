package com.mobility.vehicleservice.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.service.VehicleDocumentService;
import com.mobility.vehicleservice.service.VehicleDocumentService.DownloadedVehicleDocument;

import jakarta.validation.constraints.NotNull;

@RestController
@Validated
@RequestMapping("/api/v1/vehicle-documents")
public class VehicleDocumentController {

    private final VehicleDocumentService documentService;

    public VehicleDocumentController(
            VehicleDocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<VehicleDocumentResponse> submitDocument(
            @RequestParam UUID vehicleId,
            @RequestParam @NotNull DocumentType documentType,
            @RequestParam(required = false) String documentNumber,
            @RequestParam(required = false) LocalDate issueDate,
            @RequestParam(required = false) LocalDate expiryDate,
            @RequestParam("file") MultipartFile file) {

        VehicleDocumentResponse response = documentService.submitDocument(
                vehicleId,
                documentType,
                documentNumber,
                issueDate,
                expiryDate,
                file);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PatchMapping(
            value = "/{documentId}/resubmit",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<VehicleDocumentResponse> resubmitDocument(
            @PathVariable UUID documentId,
            @RequestParam(required = false) LocalDate issueDate,
            @RequestParam(required = false) LocalDate expiryDate,
            @RequestParam("file") MultipartFile file) {

        return ResponseEntity.ok(documentService.resubmitDocument(
                documentId, issueDate, expiryDate, file));
    }

    @GetMapping("/{documentId}/download")
    public ResponseEntity<byte[]> downloadDocument(
            @PathVariable UUID documentId) {

        DownloadedVehicleDocument document =
                documentService.downloadDocument(documentId);

        MediaType mediaType;

        try {
            mediaType = MediaType.parseMediaType(document.contentType());
        } catch (RuntimeException exception) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }

        String filename = document.originalFileName() == null
                ? "vehicle-document"
                : document.originalFileName();

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentLength(document.content().length);
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename(filename)
                        .build());
        headers.setCacheControl("no-store");
        headers.setPragma("no-cache");
        headers.set("X-Content-Type-Options", "nosniff");

        return new ResponseEntity<>(
                document.content(), headers, HttpStatus.OK);
    }

    @GetMapping("/{documentId}")
    public ResponseEntity<VehicleDocumentResponse> getDocumentById(
            @PathVariable UUID documentId) {
        return ResponseEntity.ok(
                documentService.getDocumentById(documentId));
    }

    @GetMapping("/vehicle/{vehicleId}")
    public ResponseEntity<List<VehicleDocumentResponse>>
            getDocumentsByVehicleId(@PathVariable UUID vehicleId) {
        return ResponseEntity.ok(
                documentService.getDocumentsByVehicleId(vehicleId));
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    @GetMapping("/status")
    public ResponseEntity<List<VehicleDocumentResponse>> getDocumentsByStatus(
            @RequestParam DocumentVerificationStatus status) {
        return ResponseEntity.ok(
                documentService.getDocumentsByStatus(status));
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    @GetMapping("/pending")
    public ResponseEntity<List<VehicleDocumentResponse>> getPendingDocuments() {
        return ResponseEntity.ok(documentService.getPendingDocuments());
    }
}
