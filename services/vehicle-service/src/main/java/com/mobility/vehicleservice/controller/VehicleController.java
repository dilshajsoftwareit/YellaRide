
package com.mobility.vehicleservice.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.vehicleservice.dto.VehicleRequest;
import com.mobility.vehicleservice.dto.VehicleResponse;
import com.mobility.vehicleservice.enums.VehicleStatus;
import com.mobility.vehicleservice.service.VehicleService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/vehicles")
@Validated
public class VehicleController {

    private final VehicleService vehicleService;

    public VehicleController(VehicleService vehicleService) {
        this.vehicleService = vehicleService;
    }

    /**
     * Register a vehicle.
     *
     * Intended for authenticated drivers.
     */
    @PostMapping
    public ResponseEntity<VehicleResponse> registerVehicle(
            @Valid @RequestBody VehicleRequest request) {

        VehicleResponse response =
                vehicleService.registerVehicle(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    /**
     * Retrieve a vehicle using its ID.
     *
     * Intended for ADMIN and OPERATIONS.
     */
    @GetMapping("/{vehicleId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    public ResponseEntity<VehicleResponse> getVehicleById(
            @PathVariable UUID vehicleId) {

        VehicleResponse response =
                vehicleService.getVehicleById(vehicleId);

        return ResponseEntity.ok(response);
    }

    /**
     * Retrieve all vehicles registered by a driver.
     *
     * Intended for ADMIN and OPERATIONS.
     */
    @GetMapping("/driver/{driverId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    public ResponseEntity<List<VehicleResponse>> getVehiclesByDriverId(
            @PathVariable UUID driverId) {

        List<VehicleResponse> response =
                vehicleService.getVehiclesByDriverId(driverId);

        return ResponseEntity.ok(response);
    }

    /**
     * Update vehicle verification status.
     *
     * Intended for ADMIN and OPERATIONS.
     */
    @PutMapping("/{vehicleId}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    public ResponseEntity<VehicleResponse> updateVehicleStatus(
            @PathVariable UUID vehicleId,
            @RequestParam VehicleStatus status) {

        VehicleResponse response =
                vehicleService.updateVehicleStatus(vehicleId, status);

        return ResponseEntity.ok(response);
    }
}
