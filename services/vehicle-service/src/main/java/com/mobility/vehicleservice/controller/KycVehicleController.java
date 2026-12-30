package com.mobility.vehicleservice.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.vehicleservice.dto.KycVehicleResponse;
import com.mobility.vehicleservice.dto.VehicleRequest;
import com.mobility.vehicleservice.service.VehicleService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/kyc/vehicle")
@PreAuthorize("hasRole('DRIVER')")
@Validated
public class KycVehicleController {

    private final VehicleService vehicleService;

    public KycVehicleController(VehicleService vehicleService) {
        this.vehicleService = vehicleService;
    }

    @PostMapping
    public ResponseEntity<KycVehicleResponse> registerVehicle(
            @Valid @RequestBody VehicleRequest request) {

        KycVehicleResponse response =
                KycVehicleResponse.from(
                        vehicleService.registerVehicle(request));

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    @GetMapping
    public ResponseEntity<KycVehicleResponse> getMyVehicle() {

        KycVehicleResponse response =
                KycVehicleResponse.from(
                        vehicleService.getMyVehicle());

        return ResponseEntity.ok(response);
    }
}
