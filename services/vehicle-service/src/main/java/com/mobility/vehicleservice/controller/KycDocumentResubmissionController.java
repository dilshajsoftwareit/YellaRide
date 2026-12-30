package com.mobility.vehicleservice.controller;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.Set;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.dto.VehicleResponse;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.service.VehicleDocumentService;
import com.mobility.vehicleservice.service.VehicleService;

@RestController
@RequestMapping("/kyc/resubmit")
@PreAuthorize("hasRole('DRIVER')")
public class KycDocumentResubmissionController {

    private static final Set<DocumentType> ALLOWED_TYPES =
            EnumSet.of(
                    DocumentType.AADHAAR,
                    DocumentType.PAN,
                    DocumentType.DRIVING_LICENCE,
                    DocumentType.REGISTRATION_CERTIFICATE);

    private final VehicleService vehicleService;
    private final VehicleDocumentService documentService;

    public KycDocumentResubmissionController(
            VehicleService vehicleService,
            VehicleDocumentService documentService) {
        this.vehicleService = vehicleService;
        this.documentService = documentService;
    }

    @PatchMapping(
            value = "/{documentType}",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<VehicleDocumentResponse> resubmitDocument(
            @PathVariable DocumentType documentType,
            @RequestParam(required = false) LocalDate issueDate,
            @RequestParam(required = false) LocalDate expiryDate,
            @RequestParam("file") MultipartFile file) {

        if (!ALLOWED_TYPES.contains(documentType)) {
            throw new IllegalArgumentException(
                    "Unsupported KYC document type for resubmission.");
        }

        VehicleResponse vehicle = vehicleService.getMyVehicle();

        VehicleDocumentResponse document =
                documentService.getDocumentsByVehicleId(vehicle.getId())
                        .stream()
                        .filter(item ->
                                item.getDocumentType() == documentType)
                        .filter(item ->
                                item.getVerificationStatus()
                                        == DocumentVerificationStatus.RESUBMISSION_REQUIRED)
                        .max(Comparator.comparing(
                                VehicleDocumentResponse::getSubmittedAt,
                                Comparator.nullsFirst(
                                        Comparator.naturalOrder())))
                        .orElseThrow(() -> new IllegalStateException(
                                "No document of this type is awaiting resubmission."));

        return ResponseEntity.ok(
                documentService.resubmitDocument(
                        document.getId(),
                        issueDate,
                        expiryDate,
                        file));
    }
}
