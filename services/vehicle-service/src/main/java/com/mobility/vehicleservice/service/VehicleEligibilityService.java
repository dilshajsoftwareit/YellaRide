package com.mobility.vehicleservice.service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.vehicleservice.dto.VehicleEligibilityResponse;
import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.enums.OwnershipType;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;

@Service
@Transactional(readOnly = true)
public class VehicleEligibilityService {

    private final VehicleRepository vehicleRepository;
    private final VehicleDocumentRepository vehicleDocumentRepository;

    public VehicleEligibilityService(
            VehicleRepository vehicleRepository,
            VehicleDocumentRepository vehicleDocumentRepository) {
        this.vehicleRepository = vehicleRepository;
        this.vehicleDocumentRepository = vehicleDocumentRepository;
    }

    public VehicleEligibilityResponse checkEligibility(UUID vehicleId) {
        if (vehicleId == null) {
            throw new IllegalArgumentException("Vehicle ID cannot be null.");
        }

        Vehicle vehicle = findVehicle(vehicleId);
        List<String> reasons = getEligibilityReasons(vehicle);

        return new VehicleEligibilityResponse(
                vehicleId,
                reasons.isEmpty(),
                reasons);
    }

    public void validateForActivation(Vehicle vehicle) {
        if (vehicle == null || vehicle.getId() == null) {
            throw new IllegalArgumentException(
                    "A valid vehicle is required for eligibility validation.");
        }

        List<String> reasons = getEligibilityReasons(vehicle);

        if (!reasons.isEmpty()) {
            throw new IllegalStateException(
                    "Vehicle cannot be activated: "
                            + String.join(" ", reasons));
        }
    }

    private List<String> getEligibilityReasons(Vehicle vehicle) {
        List<String> reasons = new ArrayList<>();

        checkIdentityDocuments(vehicle.getId(), reasons);

        checkRequiredDocument(
                vehicle.getId(),
                DocumentType.DRIVING_LICENCE,
                "Driving Licence",
                true,
                reasons);

        checkRequiredDocument(
                vehicle.getId(),
                DocumentType.REGISTRATION_CERTIFICATE,
                "Registration Certificate (RC)",
                true,
                reasons);

        checkOwnershipConsent(vehicle, reasons);

        return reasons;
    }

    /**
     * Aadhaar OR PAN is mandatory.
     * At least one must be verified. Both are not required.
     */
    private void checkIdentityDocuments(
            UUID vehicleId,
            List<String> reasons) {

        List<VehicleDocument> aadhaarDocuments =
                vehicleDocumentRepository.findAllByVehicleIdAndDocumentType(
                        vehicleId,
                        DocumentType.AADHAAR);

        List<VehicleDocument> panDocuments =
                vehicleDocumentRepository.findAllByVehicleIdAndDocumentType(
                        vehicleId,
                        DocumentType.PAN);

        boolean aadhaarVerified = hasVerifiedDocument(aadhaarDocuments);
        boolean panVerified = hasVerifiedDocument(panDocuments);

        if (aadhaarVerified || panVerified) {
            return;
        }

        boolean aadhaarSubmitted =
                aadhaarDocuments != null && !aadhaarDocuments.isEmpty();

        boolean panSubmitted =
                panDocuments != null && !panDocuments.isEmpty();

        if (!aadhaarSubmitted && !panSubmitted) {
            reasons.add(
                    "Either Aadhaar or PAN must be submitted and verified.");
        } else {
            reasons.add(
                    "Either Aadhaar or PAN must be verified before "
                            + "the vehicle can be activated.");
        }
    }

    private boolean hasVerifiedDocument(List<VehicleDocument> documents) {
        return documents != null && documents.stream()
                .anyMatch(document ->
                        document != null
                                && document.getVerificationStatus()
                                == DocumentVerificationStatus.VERIFIED);
    }

    private void checkRequiredDocument(
            UUID vehicleId,
            DocumentType documentType,
            String documentName,
            boolean checkExpiry,
            List<String> reasons) {

        List<VehicleDocument> documents =
                vehicleDocumentRepository.findAllByVehicleIdAndDocumentType(
                        vehicleId,
                        documentType);

        if (documents == null || documents.isEmpty()) {
            reasons.add(documentName + " has not been submitted.");
            return;
        }

        LocalDate today = LocalDate.now();

        boolean validVerifiedDocument = documents.stream()
                .anyMatch(document ->
                        isVerifiedAndValid(document, today, checkExpiry));

        if (validVerifiedDocument) {
            return;
        }

        boolean verifiedDocumentExists = documents.stream()
                .anyMatch(document ->
                        document.getVerificationStatus()
                                == DocumentVerificationStatus.VERIFIED);

        if (verifiedDocumentExists && checkExpiry) {
            reasons.add(
                    documentName
                            + " has expired. Submit a valid document.");
        } else {
            reasons.add(
                    documentName
                            + " must be verified before the vehicle "
                            + "can be activated.");
        }
    }

    private boolean isVerifiedAndValid(
            VehicleDocument document,
            LocalDate today,
            boolean checkExpiry) {

        if (document == null
                || document.getVerificationStatus()
                != DocumentVerificationStatus.VERIFIED) {
            return false;
        }

        if (!checkExpiry) {
            return true;
        }

        LocalDate expiryDate = document.getExpiryDate();

        return expiryDate == null || !expiryDate.isBefore(today);
    }

    private void checkOwnershipConsent(
            Vehicle vehicle,
            List<String> reasons) {

        if (vehicle.getOwnership() == null) {
            reasons.add("Vehicle ownership type is not specified.");
            return;
        }

        if (vehicle.getOwnership() == OwnershipType.BORROWED
                && !vehicle.isOwnerConsentVerified()) {
            reasons.add(
                    "Owner consent must be verified for borrowed vehicles.");
        }
    }

    private Vehicle findVehicle(UUID vehicleId) {
        return vehicleRepository.findById(vehicleId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Vehicle not found with ID: " + vehicleId));
    }
}
