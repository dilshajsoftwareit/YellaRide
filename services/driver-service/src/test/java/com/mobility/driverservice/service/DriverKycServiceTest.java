package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverKycResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.repository.DriverDocumentRepository;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.repository.DriverSelfieRepository;

@ExtendWith(MockitoExtension.class)
class DriverKycServiceTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID DRIVER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverDocumentRepository documentRepository;

    @Mock
    private DriverSelfieRepository selfieRepository;

    @InjectMocks
    private DriverKycService kycService;

    private Driver driver;

    @BeforeEach
    void setUp() {
        driver = createDriver(VerificationStatus.PENDING);
    }

    @Test
    void shouldRejectNullUserId() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(null)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(
                driverRepository,
                documentRepository,
                selfieRepository
        );
    }

    @Test
    void shouldRejectWhenDriverProfileDoesNotExist() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(driverRepository, never()).findByIdForUpdate(DRIVER_ID);
        verifyNoInteractions(documentRepository, selfieRepository);
    }

    @Test
    void shouldRejectWhenDriverDisappearsBeforeLockedLookup() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(driverRepository.findByIdForUpdate(DRIVER_ID))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verifyNoInteractions(documentRepository, selfieRepository);
    }

    @Test
    void shouldReturnApprovedWhenKycIsAlreadyApproved() {
        driver.setVerificationStatus(VerificationStatus.APPROVED);
        mockDriverLookups();

        DriverKycResponse response = kycService.submitKyc(USER_ID);

        assertNotNull(response);
        assertEquals(VerificationStatus.APPROVED, driver.getVerificationStatus());

        verify(driverRepository, never()).save(driver);
        verifyNoInteractions(documentRepository, selfieRepository);
    }

    @Test
    void shouldRejectWhenKycIsAlreadyUnderReview() {
        driver.setVerificationStatus(VerificationStatus.UNDER_REVIEW);
        mockDriverLookups();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verifyNoInteractions(documentRepository, selfieRepository);
        verify(driverRepository, never()).save(driver);
    }

    @Test
    void shouldRejectWhenNoMandatoryDocumentsAreUploaded() {
        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
        verify(driverRepository, never()).save(driver);
    }

    @Test
    void shouldRejectWhenDrivingLicenceIsMissing() {
        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        document(DriverDocumentType.RC),
                        document(DriverDocumentType.AADHAAR)
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenVehicleRcIsMissing() {
        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        document(DriverDocumentType.LICENCE),
                        document(DriverDocumentType.PAN)
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenMandatoryDocumentHasNoStorageKey() {
        DriverDocument licence = document(DriverDocumentType.LICENCE);
        licence.setStorageKey(" ");

        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        licence,
                        document(DriverDocumentType.RC),
                        document(DriverDocumentType.AADHAAR)
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenMandatoryDocumentStatusIsNotEligible() {
        DriverDocument licence = document(DriverDocumentType.LICENCE);
        licence.setStatus(DriverDocumentStatus.PENDING);

        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        licence,
                        document(DriverDocumentType.RC),
                        document(DriverDocumentType.AADHAAR)
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenMandatoryDocumentIsExpired() {
        DriverDocument licence = document(DriverDocumentType.LICENCE);
        licence.setExpiryDate(LocalDate.now().minusDays(1));

        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        licence,
                        document(DriverDocumentType.RC),
                        document(DriverDocumentType.PAN)
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenNeitherIdentityProofIsProvided() {
        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        document(DriverDocumentType.LICENCE),
                        document(DriverDocumentType.RC)
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenIdentityProofHasNoStorageKey() {
        DriverDocument aadhaar = document(DriverDocumentType.AADHAAR);
        aadhaar.setStorageKey(null);

        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        document(DriverDocumentType.LICENCE),
                        document(DriverDocumentType.RC),
                        aadhaar
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenIdentityProofIsNotEligible() {
        DriverDocument pan = document(DriverDocumentType.PAN);
        pan.setStatus(DriverDocumentStatus.REJECTED);

        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        document(DriverDocumentType.LICENCE),
                        document(DriverDocumentType.RC),
                        pan
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenIdentityProofIsExpired() {
        DriverDocument aadhaar = document(DriverDocumentType.AADHAAR);
        aadhaar.setExpiryDate(LocalDate.now().minusDays(1));

        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(
                        document(DriverDocumentType.LICENCE),
                        document(DriverDocumentType.RC),
                        aadhaar
                ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(selfieRepository);
    }

    @Test
    void shouldRejectWhenSelfieIsMissing() {
        mockDriverLookups();
        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(validDocumentsWithAadhaar());
        when(selfieRepository.existsByDriverId(DRIVER_ID))
                .thenReturn(false);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycService.submitKyc(USER_ID)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(driverRepository, never()).save(driver);
    }

    @Test
    void shouldSubmitKycWithAadhaarAsIdentityProof() {
        mockValidSubmission(validDocumentsWithAadhaar());

        DriverKycResponse response = kycService.submitKyc(USER_ID);

        assertNotNull(response);
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
        verify(driverRepository).save(driver);
    }

    @Test
    void shouldSubmitKycWithPanAsIdentityProof() {
        mockValidSubmission(List.of(
                document(DriverDocumentType.LICENCE),
                document(DriverDocumentType.RC),
                document(DriverDocumentType.PAN)
        ));

        DriverKycResponse response = kycService.submitKyc(USER_ID);

        assertNotNull(response);
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
        verify(driverRepository).save(driver);
    }

    @Test
    void shouldSubmitKycWhenBothIdentityProofsAreProvided() {
        mockValidSubmission(List.of(
                document(DriverDocumentType.LICENCE),
                document(DriverDocumentType.RC),
                document(DriverDocumentType.AADHAAR),
                document(DriverDocumentType.PAN)
        ));

        DriverKycResponse response = kycService.submitKyc(USER_ID);

        assertNotNull(response);
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
        verify(driverRepository).save(driver);
    }

    @Test
    void shouldAcceptApprovedDocumentsForSubmission() {
        List<DriverDocument> documents = List.of(
                document(DriverDocumentType.LICENCE, DriverDocumentStatus.APPROVED),
                document(DriverDocumentType.RC, DriverDocumentStatus.APPROVED),
                document(DriverDocumentType.AADHAAR, DriverDocumentStatus.APPROVED)
        );

        mockValidSubmission(documents);

        DriverKycResponse response = kycService.submitKyc(USER_ID);

        assertNotNull(response);
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
    }

    @Test
    void shouldAcceptDocumentWithExpiryDateToday() {
        DriverDocument licence = document(DriverDocumentType.LICENCE);
        licence.setExpiryDate(LocalDate.now());

        mockValidSubmission(List.of(
                licence,
                document(DriverDocumentType.RC),
                document(DriverDocumentType.AADHAAR)
        ));

        DriverKycResponse response = kycService.submitKyc(USER_ID);

        assertNotNull(response);
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
    }

    @Test
    void shouldAcceptDocumentsWithoutExpiryDate() {
        DriverDocument licence = document(DriverDocumentType.LICENCE);
        DriverDocument rc = document(DriverDocumentType.RC);
        DriverDocument aadhaar = document(DriverDocumentType.AADHAAR);

        licence.setExpiryDate(null);
        rc.setExpiryDate(null);
        aadhaar.setExpiryDate(null);

        mockValidSubmission(List.of(licence, rc, aadhaar));

        DriverKycResponse response = kycService.submitKyc(USER_ID);

        assertNotNull(response);
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
    }

    @Test
    void shouldPreservePreviousKycRejectionDetailsOnResubmission() {
        driver.setVerificationStatus(VerificationStatus.REJECTED);
        driver.setLastKycRejectionReason("Previous document review rejection");

        mockValidSubmission(validDocumentsWithAadhaar());

        kycService.submitKyc(USER_ID);

        assertEquals(
                "Previous document review rejection",
                driver.getLastKycRejectionReason()
        );
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
        verify(driverRepository).save(driver);
    }

    private void mockDriverLookups() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(driverRepository.findByIdForUpdate(DRIVER_ID))
                .thenReturn(Optional.of(driver));
    }

    private void mockValidSubmission(List<DriverDocument> documents) {
        mockDriverLookups();

        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(documents);

        when(selfieRepository.existsByDriverId(DRIVER_ID))
                .thenReturn(true);
    }

    private List<DriverDocument> validDocumentsWithAadhaar() {
        return List.of(
                document(DriverDocumentType.LICENCE),
                document(DriverDocumentType.RC),
                document(DriverDocumentType.AADHAAR)
        );
    }

    private Driver createDriver(VerificationStatus status) {
        Driver result = new Driver();
        result.setId(DRIVER_ID);
        result.setUserId(USER_ID);
        result.setVerificationStatus(status);
        return result;
    }

    private DriverDocument document(DriverDocumentType type) {
        return document(type, DriverDocumentStatus.UPLOADED);
    }

    private DriverDocument document(
            DriverDocumentType type,
            DriverDocumentStatus status) {

        DriverDocument result = new DriverDocument();
        result.setId(UUID.randomUUID());
        result.setDriverId(DRIVER_ID);
        result.setDocumentType(type);
        result.setStorageKey("kyc/" + type.name().toLowerCase() + ".pdf");
        result.setStatus(status);
        return result;
    }
}
