package com.mobility.vehicleservice.controller;

import java.time.LocalDate;
import java.util.EnumSet;
import java.util.Set;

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
import com.mobility.vehicleservice.dto.VehicleResponse;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.service.VehicleDocumentService;
import com.mobility.vehicleservice.service.VehicleService;

@RestController
@RequestMapping("/kyc/identity")
@PreAuthorize("hasRole('DRIVER')")
public class KycIdentityUploadController {

    private static final Set<DocumentType> ALLOWED_DOCUMENT_TYPES =
            EnumSet.of(
                    DocumentType.AADHAAR,
                    DocumentType.PAN,
                    DocumentType.DRIVING_LICENCE);

    private final VehicleService vehicleService;
    private final VehicleDocumentService documentService;

    public KycIdentityUploadController(
            VehicleService vehicleService,
            VehicleDocumentService documentService) {
        this.vehicleService = vehicleService;
        this.documentService = documentService;
    }

    @PostMapping(
            value = "/manual-upload",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<VehicleDocumentResponse> uploadIdentityDocument(
            @RequestParam DocumentType documentType,
            @RequestParam(required = false) String documentNumber,
            @RequestParam(required = false) LocalDate issueDate,
            @RequestParam(required = false) LocalDate expiryDate,
            @RequestParam("file") MultipartFile file) {

        if (!ALLOWED_DOCUMENT_TYPES.contains(documentType)) {
            throw new IllegalArgumentException(
                    "Only Aadhaar, PAN and Driving Licence documents "
                    + "are accepted by this endpoint.");
        }

        VehicleResponse vehicle = vehicleService.getMyVehicle();

        VehicleDocumentResponse response =
                documentService.submitDocument(
                        vehicle.getId(),
                        documentType,
                        documentNumber,
                        issueDate,
                        expiryDate,
                        file);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }
}
