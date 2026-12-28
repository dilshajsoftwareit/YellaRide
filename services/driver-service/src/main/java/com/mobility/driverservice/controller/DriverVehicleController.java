package com.mobility.driverservice.controller;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.driverservice.dto.DriverVehicleRequest;
import com.mobility.driverservice.dto.DriverVehicleResponse;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverVehicleAssignmentService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/driver/vehicle")
public class DriverVehicleController {

    private final DriverVehicleAssignmentService assignmentService;

    public DriverVehicleController(DriverVehicleAssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @PutMapping
    public ResponseEntity<DriverVehicleResponse> assignVehicle(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody DriverVehicleRequest request) {
        UUID userId = AuthenticatedUser.getUserId(jwt);
        return ResponseEntity.ok(assignmentService.assignVehicle(userId, request));
    }

    @GetMapping
    public ResponseEntity<DriverVehicleResponse> getAssignedVehicle(
            @AuthenticationPrincipal Jwt jwt) {
        UUID userId = AuthenticatedUser.getUserId(jwt);
        return ResponseEntity.ok(assignmentService.getAssignedVehicle(userId));
    }

    @DeleteMapping
    public ResponseEntity<Void> removeVehicleAssignment(
            @AuthenticationPrincipal Jwt jwt) {
        UUID userId = AuthenticatedUser.getUserId(jwt);
        assignmentService.removeVehicleAssignment(userId);
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }
}
