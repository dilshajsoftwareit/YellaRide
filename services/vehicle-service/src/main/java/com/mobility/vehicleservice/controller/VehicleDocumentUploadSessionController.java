package com.mobility.vehicleservice.controller;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.VehiclePhotoAngle;
import com.mobility.vehicleservice.service.VehicleDocumentUploadSessionService;
import com.mobility.vehicleservice.service.VehicleDocumentUploadSessionService.UploadSessionCreatedResponse;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/kyc/upload-sessions")
@PreAuthorize("hasRole('DRIVER')")
public class VehicleDocumentUploadSessionController {

    private final VehicleDocumentUploadSessionService uploadSessionService;

    public VehicleDocumentUploadSessionController(
            VehicleDocumentUploadSessionService uploadSessionService) {
        this.uploadSessionService = uploadSessionService;
    }

    @PostMapping
    public ResponseEntity<UploadSessionCreatedResponse> createSession(
            @Valid @RequestBody CreateUploadSessionRequest request) {

        UploadSessionCreatedResponse response =
                uploadSessionService.createSession(
                        request.vehicleId(),
                        request.documentType(),
                        request.photoAngle(),
                        request.documentNumber(),
                        request.issueDate(),
                        request.expiryDate(),
                        request.originalFileName(),
                        request.contentType(),
                        request.expectedFileSizeBytes());

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/{sessionId}/complete")
    public ResponseEntity<VehicleDocumentResponse> completeSession(
            @PathVariable UUID sessionId) {

        VehicleDocumentResponse response =
                uploadSessionService.completeSession(sessionId);

        return ResponseEntity.ok(response);
    }

    public record CreateUploadSessionRequest(
            @NotNull UUID vehicleId,
            @NotNull DocumentType documentType,
            VehiclePhotoAngle photoAngle,
            @Size(max = 100) String documentNumber,
            LocalDate issueDate,
            LocalDate expiryDate,
            @NotBlank @Size(max = 255) String originalFileName,
            @NotBlank String contentType,
            @NotNull @Positive Long expectedFileSizeBytes) {
    }
}
