package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.enums.OwnershipType;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class VehicleEligibilityServiceTest {

    @Mock
    private VehicleRepository vehicleRepository;

    @Mock
    private VehicleDocumentRepository vehicleDocumentRepository;

    @InjectMocks
    private VehicleEligibilityService eligibilityService;

    private UUID vehicleId;
    private Vehicle vehicle;
    private Map<DocumentType, List<VehicleDocument>> documents;

    @BeforeEach
    void setUp() {
        vehicleId = UUID.randomUUID();

        vehicle = new Vehicle();
        vehicle.setId(vehicleId);
        vehicle.setDriverId(UUID.randomUUID());
        vehicle.setOwnership(OwnershipType.OWN);
        vehicle.setOwnerConsentVerified(false);

        documents = new EnumMap<>(DocumentType.class);

        for (DocumentType type : DocumentType.values()) {
            documents.put(type, new ArrayList<>());
        }

        mockVehicle();
        mockDocuments();
    }

    @Test
    void shouldRejectNullVehicleId() {
        assertThrows(
                IllegalArgumentException.class,
                () -> eligibilityService.checkEligibility(null));

        verifyNoInteractions(vehicleRepository, vehicleDocumentRepository);
    }

    @Test
    void shouldThrowWhenVehicleDoesNotExist() {
        when(vehicleRepository.findById(vehicleId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> eligibilityService.checkEligibility(vehicleId));
    }

    @Test
    void shouldApproveVehicleWithVerifiedAadhaarWithoutPan() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        assertEligible();
    }

    @Test
    void shouldApproveVehicleWithVerifiedPanWithoutAadhaar() {
        addDocument(DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        assertEligible();
    }

    @Test
    void shouldApproveVehicleWhenBothIdentityDocumentsAreVerified() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addDocument(DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        assertEligible();
    }

    @Test
    void shouldRejectVehicleWhenBothIdentityDocumentsAreMissing() {
        addVerifiedVehicleDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Aadhaar or PAN");
    }

    @Test
    void shouldRejectVehicleWhenAadhaarIsPendingAndPanIsMissing() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.PENDING, null);

        addVerifiedVehicleDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Aadhaar or PAN");
    }

    @Test
    void shouldRejectVehicleWhenPanIsPendingAndAadhaarIsMissing() {
        addDocument(DocumentType.PAN,
                DocumentVerificationStatus.PENDING, null);

        addVerifiedVehicleDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Aadhaar or PAN");
    }

    @Test
    void shouldRejectVehicleWhenDrivingLicenceIsMissing() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addDocument(DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Driving Licence");
    }

    @Test
    void shouldRejectVehicleWhenRcIsMissing() {
        addDocument(DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED, null);

        addDocument(DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Registration Certificate");
    }

    @Test
    void shouldRejectVehicleWhenDrivingLicenceIsExpired() {
        addVerifiedVehicleDocuments();

        replaceDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().minusDays(1));

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Driving Licence");
        assertReasonContains(response.getReasons(), "expired");
    }

    @Test
    void shouldRejectVehicleWhenRcIsExpired() {
        addVerifiedVehicleDocuments();

        replaceDocument(
                DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().minusDays(1));

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Registration Certificate");
        assertReasonContains(response.getReasons(), "expired");
    }

    @Test
    void shouldRejectVehicleWhenDrivingLicenceIsNotVerified() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addDocument(DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.PENDING,
                LocalDate.now().plusDays(30));

        addDocument(DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Driving Licence");
    }

    @Test
    void shouldRejectBorrowedVehicleWithoutOwnerConsent() {
        vehicle.setOwnership(OwnershipType.BORROWED);
        vehicle.setOwnerConsentVerified(false);

        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Owner consent");
    }

    @Test
    void shouldApproveBorrowedVehicleWithVerifiedOwnerConsent() {
        vehicle.setOwnership(OwnershipType.BORROWED);
        vehicle.setOwnerConsentVerified(true);

        addDocument(DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        assertEligible();
    }

    @Test
    void shouldApproveOwnedVehicleWithoutOptionalInsuranceAndPuc() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        assertEligible();
    }

    @Test
    void shouldNotRequireInsuranceOrPucVerification() {
        addDocument(DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        addDocument(DocumentType.INSURANCE,
                DocumentVerificationStatus.PENDING,
                LocalDate.now().plusDays(30));

        addDocument(DocumentType.POLLUTION_UNDER_CONTROL,
                DocumentVerificationStatus.PENDING,
                LocalDate.now().plusDays(30));

        assertEligible();
    }

    @Test
    void shouldAcceptVerifiedDocumentsWithoutExpiryDate() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addDocument(DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED, null);

        addDocument(DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED, null);

        assertEligible();
    }

    @Test
    void shouldRejectVehicleWhenOwnershipTypeIsMissing() {
        vehicle.setOwnership(null);

        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "ownership type");
    }

    @Test
    void shouldAllowActivationWhenAadhaarAndRequiredVehicleDocumentsAreVerified() {
        addDocument(DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        assertDoesNotThrow(
                () -> eligibilityService.validateForActivation(vehicle));
    }

    @Test
    void shouldAllowActivationWhenPanAndRequiredVehicleDocumentsAreVerified() {
        addDocument(DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED, null);

        addVerifiedVehicleDocuments();

        assertDoesNotThrow(
                () -> eligibilityService.validateForActivation(vehicle));
    }

    @Test
    void shouldRejectActivationWhenIdentityDocumentsAreMissing() {
        addVerifiedVehicleDocuments();

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> eligibilityService.validateForActivation(vehicle));

        assertTrue(exception.getMessage().contains("Aadhaar or PAN"));
    }

    @Test
    void shouldRejectActivationForNullVehicle() {
        assertThrows(
                IllegalArgumentException.class,
                () -> eligibilityService.validateForActivation(null));
    }

    private void assertEligible() {
        var response = eligibilityService.checkEligibility(vehicleId);

        assertTrue(response.isEligible(), response.getReasons().toString());
        assertTrue(response.getReasons().isEmpty());
    }

    private void mockVehicle() {
        when(vehicleRepository.findById(vehicleId))
                .thenReturn(Optional.of(vehicle));
    }

    private void mockDocuments() {
        for (DocumentType type : List.of(
                DocumentType.AADHAAR,
                DocumentType.PAN,
                DocumentType.DRIVING_LICENCE,
                DocumentType.REGISTRATION_CERTIFICATE)) {

            when(vehicleDocumentRepository
                    .findAllByVehicleIdAndDocumentType(vehicleId, type))
                    .thenAnswer(invocation -> documents.get(type));
        }
    }

    private void addVerifiedVehicleDocuments() {
        addDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        addDocument(
                DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));
    }

    private void addDocument(
            DocumentType type,
            DocumentVerificationStatus status,
            LocalDate expiryDate) {

        VehicleDocument document = new VehicleDocument();
        document.setVehicleId(vehicleId);
        document.setDocumentType(type);
        document.setVerificationStatus(status);
        document.setExpiryDate(expiryDate);

        documents.get(type).add(document);
    }

    private void replaceDocument(
            DocumentType type,
            DocumentVerificationStatus status,
            LocalDate expiryDate) {

        documents.get(type).clear();
        addDocument(type, status, expiryDate);
    }

    private void assertReasonContains(
            List<String> reasons,
            String expectedText) {

        assertTrue(
                reasons.stream().anyMatch(reason ->
                        reason.toLowerCase().contains(
                                expectedText.toLowerCase())),
                "Expected reason containing: " + expectedText
                        + ", but got: " + reasons);
    }
}
