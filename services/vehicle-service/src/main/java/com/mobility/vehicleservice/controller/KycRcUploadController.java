package com.mobility.vehicleservice.controller;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.service.VehicleDocumentService;

import jakarta.validation.constraints.NotNull;

@RestController
@RequestMapping("/kyc/rc")
@PreAuthorize("hasRole('DRIVER')")
public class KycRcUploadController {

    private final VehicleDocumentService documentService;

    public KycRcUploadController(
            VehicleDocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(
            value = "/upload",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<VehicleDocumentResponse> uploadRc(
            @RequestParam @NotNull UUID vehicleId,
            @RequestParam(required = false) LocalDate issueDate,
            @RequestParam(required = false) LocalDate expiryDate,
            @RequestParam("file") MultipartFile file) {

        VehicleDocumentResponse response =
                documentService.submitDocument(
                        vehicleId,
                        DocumentType.REGISTRATION_CERTIFICATE,
                        null,
                        issueDate,
                        expiryDate,
                        file);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }
}
