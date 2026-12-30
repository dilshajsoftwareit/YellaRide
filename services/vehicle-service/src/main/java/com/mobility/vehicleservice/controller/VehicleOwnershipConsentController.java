package com.mobility.vehicleservice.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import com.mobility.vehicleservice.dto.VehicleOwnershipConsentRequest;
import com.mobility.vehicleservice.dto.VehicleOwnershipConsentResponse;
import com.mobility.vehicleservice.service.VehicleOwnershipConsentService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@RestController
@Validated
@RequestMapping("/api/v1/vehicle-ownership-consents")
public class VehicleOwnershipConsentController {

    private final VehicleOwnershipConsentService consentService;

    public VehicleOwnershipConsentController(
            VehicleOwnershipConsentService consentService) {
        this.consentService = consentService;
    }

    @PostMapping
    @PreAuthorize("hasRole('DRIVER')")
    public ResponseEntity<VehicleOwnershipConsentResponse> createConsent(
            @Valid @RequestBody VehicleOwnershipConsentRequest request) {

        VehicleOwnershipConsentResponse response =
                consentService.createConsentRequest(request);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/{consentId}/send-otp")
    @PreAuthorize("hasRole('DRIVER')")
    public ResponseEntity<VehicleOwnershipConsentResponse> sendOtp(
            @PathVariable UUID consentId) {

        return ResponseEntity.ok(consentService.sendOtp(consentId));
    }

    /*
     * The vehicle owner may not have a YellaRide driver account.
     * OTP possession is the verification factor for this endpoint.
     */
    @PostMapping("/{consentId}/verify-otp")
    public ResponseEntity<VehicleOwnershipConsentResponse> verifyOtp(
            @PathVariable UUID consentId,
            @Valid @RequestBody VerifyOtpRequest request) {

        return ResponseEntity.ok(
                consentService.verifyOtp(consentId, request.otp()));
    }

    @PostMapping("/{consentId}/reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    public ResponseEntity<VehicleOwnershipConsentResponse> rejectConsent(
            @PathVariable UUID consentId,
            @Valid @RequestBody RejectConsentRequest request) {

        return ResponseEntity.ok(
                consentService.rejectConsent(consentId, request.reason()));
    }

    /*
     * The service checks that the caller is the owning driver,
     * or an Admin/Operations user.
     */
    @PostMapping("/{consentId}/cancel")
    public ResponseEntity<VehicleOwnershipConsentResponse> cancelConsent(
            @PathVariable UUID consentId) {

        return ResponseEntity.ok(consentService.cancelConsent(consentId));
    }

    @GetMapping("/{consentId}")
    public ResponseEntity<VehicleOwnershipConsentResponse> getConsent(
            @PathVariable UUID consentId) {

        return ResponseEntity.ok(consentService.getConsentById(consentId));
    }

    @GetMapping("/vehicle/{vehicleId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    public ResponseEntity<List<VehicleOwnershipConsentResponse>>
            getConsentsByVehicle(@PathVariable UUID vehicleId) {

        return ResponseEntity.ok(
                consentService.getConsentsByVehicle(vehicleId));
    }

    @GetMapping("/vehicle/{vehicleId}/latest")
    public ResponseEntity<VehicleOwnershipConsentResponse>
            getLatestConsentByVehicle(@PathVariable UUID vehicleId) {

        return ResponseEntity.ok(
                consentService.getLatestConsentByVehicle(vehicleId));
    }

    @GetMapping("/driver/{driverId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATIONS')")
    public ResponseEntity<List<VehicleOwnershipConsentResponse>>
            getConsentsByDriver(@PathVariable UUID driverId) {

        return ResponseEntity.ok(
                consentService.getConsentsByDriver(driverId));
    }

    public record VerifyOtpRequest(
            @NotBlank(message = "OTP is required")
            @Pattern(
                    regexp = "[0-9]{6}",
                    message = "OTP must contain exactly six digits"
            )
            String otp
    ) {}

    public record RejectConsentRequest(
            @NotBlank(message = "Rejection reason is required")
            @Size(
                    max = 500,
                    message = "Rejection reason cannot exceed 500 characters"
            )
            String reason
    ) {}
}
