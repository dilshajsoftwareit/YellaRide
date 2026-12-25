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

@ExtendWith(MockitoExtension.class)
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

        documents = new EnumMap<>(DocumentType.class);

        for (DocumentType type : DocumentType.values()) {
            documents.put(type, new ArrayList<>());
        }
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
    void shouldRejectVehicleWhenAllRequiredDocumentsAreMissing() {
        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertEquals(4, response.getReasons().size());

        assertReasonContains(response.getReasons(), "Aadhaar");
        assertReasonContains(response.getReasons(), "PAN");
        assertReasonContains(response.getReasons(), "Driving Licence");
        assertReasonContains(response.getReasons(), "Registration Certificate");
    }

    @Test
    void shouldRejectVehicleWhenAadhaarIsNotVerified() {
        addDocument(
                DocumentType.AADHAAR,
                DocumentVerificationStatus.PENDING,
                null);

        addAllOtherRequiredDocumentsAsVerified();

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Aadhaar");
        assertReasonContains(response.getReasons(), "must be verified");
    }

    @Test
    void shouldRejectVehicleWhenPanIsMissing() {
        addDocument(
                DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED,
                null);

        addDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        addDocument(
                DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "PAN");
        assertReasonContains(response.getReasons(), "not been submitted");
    }

    @Test
    void shouldRejectVehicleWhenDrivingLicenceIsExpired() {
        addAllRequiredDocumentsAsVerified();
        replaceDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().minusDays(1));

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Driving Licence");
        assertReasonContains(response.getReasons(), "expired");
    }

    @Test
    void shouldRejectVehicleWhenDrivingLicenceIsNotVerified() {
        addAllRequiredDocumentsAsVerified();
        replaceDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.PENDING,
                LocalDate.now().plusDays(30));

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Driving Licence");
        assertReasonContains(response.getReasons(), "must be verified");
    }

    @Test
    void shouldRejectVehicleWhenRcIsMissing() {
        addDocument(
                DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED,
                null);
        addDocument(
                DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED,
                null);
        addDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Registration Certificate");
    }

    @Test
    void shouldRejectVehicleWhenRcIsExpired() {
        addAllRequiredDocumentsAsVerified();
        replaceDocument(
                DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().minusDays(1));

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Registration Certificate");
        assertReasonContains(response.getReasons(), "expired");
    }

    @Test
    void shouldRejectBorrowedVehicleWithoutOwnerConsent() {
        vehicle.setOwnership(OwnershipType.BORROWED);
        vehicle.setOwnerConsentVerified(false);

        addAllRequiredDocumentsAsVerified();

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "Owner consent");
    }

    @Test
    void shouldApproveBorrowedVehicleWithVerifiedOwnerConsent() {
        vehicle.setOwnership(OwnershipType.BORROWED);
        vehicle.setOwnerConsentVerified(true);

        addAllRequiredDocumentsAsVerified();

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertTrue(response.isEligible());
        assertTrue(response.getReasons().isEmpty());
    }

    @Test
    void shouldApproveEligibleOwnedVehicleWithoutOptionalInsuranceAndPuc() {
        addAllRequiredDocumentsAsVerified();

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertTrue(response.isEligible());
        assertTrue(response.getReasons().isEmpty());
    }

    @Test
    void shouldNotRequireInsuranceOrPucVerification() {
        addAllRequiredDocumentsAsVerified();

        addDocument(
                DocumentType.INSURANCE,
                DocumentVerificationStatus.PENDING,
                LocalDate.now().plusDays(30));

        addDocument(
                DocumentType.POLLUTION_UNDER_CONTROL,
                DocumentVerificationStatus.PENDING,
                LocalDate.now().plusDays(30));

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertTrue(response.isEligible());
        assertTrue(response.getReasons().isEmpty());
    }

    @Test
    void shouldAcceptVerifiedDocumentsWithoutExpiryDate() {
        addAllRequiredDocumentsAsVerified();

        replaceDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                null);

        replaceDocument(
                DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                null);

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertTrue(response.isEligible());
    }

    @Test
    void shouldAcceptAnotherValidDocumentWhenOneSubmissionIsExpired() {
        addAllRequiredDocumentsAsVerified();

        addDocument(
                DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().minusDays(1));

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertTrue(response.isEligible());
        assertTrue(response.getReasons().isEmpty());
    }

    @Test
    void shouldRejectVehicleWhenOwnershipTypeIsMissing() {
        vehicle.setOwnership(null);

        addAllRequiredDocumentsAsVerified();

        mockVehicle();
        mockDocuments();

        var response = eligibilityService.checkEligibility(vehicleId);

        assertFalse(response.isEligible());
        assertReasonContains(response.getReasons(), "ownership type");
    }

    @Test
    void shouldAllowActivationWhenAllEligibilityRequirementsAreMet() {
        addAllRequiredDocumentsAsVerified();
        mockDocuments();

        assertDoesNotThrow(
                () -> eligibilityService.validateForActivation(vehicle));
    }

    @Test
    void shouldRejectActivationWhenRequiredDocumentsAreMissing() {
        mockDocuments();

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> eligibilityService.validateForActivation(vehicle));

        assertTrue(exception.getMessage().contains("Aadhaar"));
    }

    @Test
    void shouldRejectActivationForNullVehicle() {
        assertThrows(
                IllegalArgumentException.class,
                () -> eligibilityService.validateForActivation(null));
    }

    private void mockVehicle() {
        when(vehicleRepository.findById(vehicleId))
                .thenReturn(Optional.of(vehicle));
    }

    private void mockDocuments() {
        when(vehicleDocumentRepository
                .findAllByVehicleIdAndDocumentType(
                        vehicleId, DocumentType.AADHAAR))
                .thenReturn(documents.get(DocumentType.AADHAAR));

        when(vehicleDocumentRepository
                .findAllByVehicleIdAndDocumentType(
                        vehicleId, DocumentType.PAN))
                .thenReturn(documents.get(DocumentType.PAN));

        when(vehicleDocumentRepository
                .findAllByVehicleIdAndDocumentType(
                        vehicleId, DocumentType.DRIVING_LICENCE))
                .thenReturn(documents.get(DocumentType.DRIVING_LICENCE));

        when(vehicleDocumentRepository
                .findAllByVehicleIdAndDocumentType(
                        vehicleId, DocumentType.REGISTRATION_CERTIFICATE))
                .thenReturn(documents.get(DocumentType.REGISTRATION_CERTIFICATE));
    }

    private void addAllRequiredDocumentsAsVerified() {
        addDocument(
                DocumentType.AADHAAR,
                DocumentVerificationStatus.VERIFIED,
                null);

        addDocument(
                DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED,
                null);

        addDocument(
                DocumentType.DRIVING_LICENCE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));

        addDocument(
                DocumentType.REGISTRATION_CERTIFICATE,
                DocumentVerificationStatus.VERIFIED,
                LocalDate.now().plusDays(30));
    }

    private void addAllOtherRequiredDocumentsAsVerified() {
        addDocument(
                DocumentType.PAN,
                DocumentVerificationStatus.VERIFIED,
                null);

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
                "Expected eligibility reason containing: " + expectedText
                        + ", but got: " + reasons);
    }
}
