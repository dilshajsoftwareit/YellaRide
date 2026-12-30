package com.mobility.vehicleservice.controller;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.vehicleservice.dto.KycStatusResponse;
import com.mobility.vehicleservice.dto.KycVehicleResponse;
import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.dto.VehicleResponse;
import com.mobility.vehicleservice.service.VehicleDocumentService;
import com.mobility.vehicleservice.service.VehicleService;

@RestController
@RequestMapping("/kyc")
@PreAuthorize("hasRole('DRIVER')")
public class KycStatusController {

    private final VehicleService vehicleService;
    private final VehicleDocumentService documentService;

    public KycStatusController(
            VehicleService vehicleService,
            VehicleDocumentService documentService) {
        this.vehicleService = vehicleService;
        this.documentService = documentService;
    }

    @GetMapping("/status")
    public ResponseEntity<KycStatusResponse> getKycStatus() {

        VehicleResponse vehicle = vehicleService.getMyVehicle();

        List<VehicleDocumentResponse> documents =
                documentService.getDocumentsByVehicleId(vehicle.getId());

        KycStatusResponse response = new KycStatusResponse(
                vehicle.getId(),
                vehicle.getStatus(),
                vehicle.isOwnerConsentVerified(),
                KycVehicleResponse.from(vehicle),
                documents
        );

        return ResponseEntity.ok(response);
    }
}
