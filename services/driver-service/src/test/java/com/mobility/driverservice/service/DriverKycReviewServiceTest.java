
package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverKycReviewDecisionRequest;
import com.mobility.driverservice.dto.DriverKycReviewResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.entity.DriverSelfie;
import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.mapper.DriverDocumentMapper;
import com.mobility.driverservice.repository.DriverDocumentRepository;
import com.mobility.driverservice.repository.DriverPersonalDetailsRepository;
import com.mobility.driverservice.repository.DriverSelfieRepository;
import com.mobility.driverservice.repository.DriverRepository;

@ExtendWith(MockitoExtension.class)
class DriverKycReviewServiceTest {

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverDocumentRepository documentRepository;

    @Mock
    private DriverSelfieRepository selfieRepository;

    @Mock
    private DriverPersonalDetailsRepository personalDetailsRepository;

    private DriverKycReviewService kycReviewService;

    @BeforeEach
    void setUp() {
        kycReviewService = new DriverKycReviewService(
                driverRepository,
                documentRepository,
                new DriverDocumentMapper(),
                selfieRepository,
                personalDetailsRepository
        );
    }

    @Test
    void shouldApproveKycWithAadhaarAndLicenceAndRc() {
        Driver driver = createDriver(true);

        mockDriverAndDocuments(
                driver,
                approvedDocument(driver, DriverDocumentType.AADHAAR),
                approvedDocument(driver, DriverDocumentType.LICENCE),
                approvedDocument(driver, DriverDocumentType.RC)
        );
        mockApprovedSelfie(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(
                VerificationStatus.APPROVED,
                driver.getVerificationStatus()
        );

        assertEquals(DriverStatus.ACTIVE, driver.getDriverStatus());
        assertEquals(DriverStatus.ACTIVE, response.driverStatus());
        org.mockito.Mockito.verify(personalDetailsRepository)
                .save(org.mockito.ArgumentMatchers.argThat(details ->
                        "/api/v1/driver/selfie".equals(details.getAvatarUri())));
    }

    @Test
    void shouldApproveKycWithPanAndLicenceAndRc() {
        Driver driver = createDriver(false);

        mockDriverAndDocuments(
                driver,
                approvedDocument(driver, DriverDocumentType.PAN),
                approvedDocument(driver, DriverDocumentType.LICENCE),
                approvedDocument(driver, DriverDocumentType.RC)
        );
        mockApprovedSelfie(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(
                VerificationStatus.APPROVED,
                driver.getVerificationStatus()
        );

        assertEquals(DriverStatus.INACTIVE, response.driverStatus());
    }

    @Test
    void shouldApproveKycWhenBothIdentityDocumentsAreApproved() {
        Driver driver = createDriver(false);

        mockDriverAndDocuments(
                driver,
                approvedDocument(driver, DriverDocumentType.AADHAAR),
                approvedDocument(driver, DriverDocumentType.PAN),
                approvedDocument(driver, DriverDocumentType.LICENCE),
                approvedDocument(driver, DriverDocumentType.RC)
        );
        mockApprovedSelfie(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(
                VerificationStatus.APPROVED,
                response.verificationStatus()
        );
    }

    @Test
    void shouldRejectFinalApprovalWhenNeitherIdentityDocumentIsApproved() {
        Driver driver = createDriver(false);

        mockDriverAndDocuments(
                driver,
                approvedDocument(driver, DriverDocumentType.LICENCE),
                approvedDocument(driver, DriverDocumentType.RC)
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                )
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
    }

    @Test
    void shouldNotBlockApprovalWhenAadhaarExpiredButPanIsApproved() {
        Driver driver = createDriver(false);

        DriverDocument expiredAadhaar = createExpiredDocument(
                driver,
                DriverDocumentType.AADHAAR
        );

        mockDriverAndDocuments(
                driver,
                expiredAadhaar,
                approvedDocument(driver, DriverDocumentType.PAN),
                approvedDocument(driver, DriverDocumentType.LICENCE),
                approvedDocument(driver, DriverDocumentType.RC)
        );
        mockApprovedSelfie(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(
                DriverDocumentStatus.EXPIRED,
                expiredAadhaar.getStatus()
        );

        assertEquals(
                VerificationStatus.APPROVED,
                response.verificationStatus()
        );

        verify(documentRepository).saveAll(anyList());
    }

    @Test
    void shouldNotBlockApprovalWhenPanExpiredButAadhaarIsApproved() {
        Driver driver = createDriver(false);

        DriverDocument expiredPan = createExpiredDocument(
                driver,
                DriverDocumentType.PAN
        );

        mockDriverAndDocuments(
                driver,
                expiredPan,
                approvedDocument(driver, DriverDocumentType.AADHAAR),
                approvedDocument(driver, DriverDocumentType.LICENCE),
                approvedDocument(driver, DriverDocumentType.RC)
        );
        mockApprovedSelfie(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(
                DriverDocumentStatus.EXPIRED,
                expiredPan.getStatus()
        );

        assertEquals(
                VerificationStatus.APPROVED,
                response.verificationStatus()
        );
    }

    @Test
    void shouldPreventApprovalWhenMandatoryLicenceHasExpired() {
        Driver driver = createDriver(false);

        DriverDocument expiredLicence = createExpiredDocument(
                driver,
                DriverDocumentType.LICENCE
        );

        mockDriverAndDocuments(
                driver,
                expiredLicence,
                approvedDocument(driver, DriverDocumentType.PAN),
                approvedDocument(driver, DriverDocumentType.RC)
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                )
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        assertEquals(
                DriverDocumentStatus.EXPIRED,
                expiredLicence.getStatus()
        );

        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus()
        );
    }

    @Test
    void shouldPreventApprovalWhenMandatoryRcHasExpired() {
        Driver driver = createDriver(false);

        DriverDocument expiredRc = createExpiredDocument(
                driver,
                DriverDocumentType.RC
        );

        mockDriverAndDocuments(
                driver,
                expiredRc,
                approvedDocument(driver, DriverDocumentType.AADHAAR),
                approvedDocument(driver, DriverDocumentType.LICENCE)
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                )
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        assertEquals(
                DriverDocumentStatus.EXPIRED,
                expiredRc.getStatus()
        );
    }

    @Test
    void shouldActivateDriverWhenTrainingWasCompletedBeforeKycApproval() {
        Driver driver = createDriver(true);

        mockDriverAndApprovedDocuments(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(
                VerificationStatus.APPROVED,
                driver.getVerificationStatus()
        );

        assertEquals(DriverStatus.ACTIVE, driver.getDriverStatus());
        assertNotNull(response);
    }

    @Test
    void shouldKeepDriverInactiveWhenTrainingIsNotCompleted() {
        Driver driver = createDriver(false);

        mockDriverAndApprovedDocuments(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(
                VerificationStatus.APPROVED,
                driver.getVerificationStatus()
        );

        assertEquals(DriverStatus.INACTIVE, response.driverStatus());
    }

    @Test
    void shouldNotReactivateSuspendedDriverAfterKycApproval() {
        Driver driver = createDriver(true);
        driver.setDriverStatus(DriverStatus.SUSPENDED);

        mockDriverAndApprovedDocuments(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(DriverStatus.SUSPENDED, response.driverStatus());
    }

    @Test
    void shouldNotReactivateRejectedDriverAfterKycApproval() {
        Driver driver = createDriver(true);
        driver.setDriverStatus(DriverStatus.REJECTED);

        mockDriverAndApprovedDocuments(driver);

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision()
                );

        assertEquals(DriverStatus.REJECTED, response.driverStatus());
    }

    @Test
    void shouldPersistApplicationRejectionReasonAndTimestamp() {
        Driver driver = createDriver(false);

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));

        when(documentRepository.findAllByDriverId(driver.getId()))
                .thenReturn(List.of());

        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();

        request.setApproved(false);
        request.setReason("Driving Licence details are unclear.");

        DriverKycReviewResponse response =
                kycReviewService.decideApplication(
                        driver.getId(),
                        request
                );

        assertEquals(
                VerificationStatus.REJECTED,
                response.verificationStatus()
        );

        assertEquals(
                "Driving Licence details are unclear.",
                response.lastKycRejectionReason()
        );

        assertNotNull(response.lastKycRejectedAt());

        verify(driverRepository).save(driver);
    }

    @Test
    void shouldMarkExpiredDocumentAndPreventDocumentApproval() {
        Driver driver = createDriver(false);

        DriverDocument expiredDocument = createExpiredDocument(
                driver,
                DriverDocumentType.AADHAAR
        );

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));

        when(documentRepository.findById(expiredDocument.getId()))
                .thenReturn(Optional.of(expiredDocument));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(),
                        expiredDocument.getId(),
                        approvedDecision()
                )
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        assertEquals(
                DriverDocumentStatus.EXPIRED,
                expiredDocument.getStatus()
        );

        verify(documentRepository).save(expiredDocument);
    }

    @Test
    void shouldNotApproveKycWhenLivePhotoIsMissing() {
        Driver driver = createDriver(false);
        mockDriverAndApprovedDocuments(driver);
        when(selfieRepository.findByDriverId(driver.getId()))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(),
                        approvedDecision())
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertEquals(
                VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus());
        org.mockito.Mockito.verifyNoInteractions(personalDetailsRepository);
    }

    @Test
    void shouldNotPublishPhotoWhenAdminRejectsKyc() {
        Driver driver = createDriver(false);
        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findAllByDriverId(driver.getId()))
                .thenReturn(List.of());

        DriverKycReviewDecisionRequest rejection =
                new DriverKycReviewDecisionRequest();
        rejection.setApproved(false);
        rejection.setReason("Live photo is unclear.");

        kycReviewService.decideApplication(driver.getId(), rejection);

        assertEquals(
                VerificationStatus.REJECTED,
                driver.getVerificationStatus());
        org.mockito.Mockito.verifyNoInteractions(
                selfieRepository,
                personalDetailsRepository);
    }


    // INDIVIDUAL DOCUMENT REVIEW VALIDATION

    @Test
    void shouldApproveReviewableDocumentAndClearPreviousRejectionReason() {
        Driver driver = createDriver(false);
        DriverDocument document = approvedDocument(
                driver, DriverDocumentType.LICENCE);
        document.setStatus(DriverDocumentStatus.UPLOADED);
        document.setRejectionReason("Previous rejection");

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findById(document.getId()))
                .thenReturn(Optional.of(document));
        when(documentRepository.findAllByDriverId(driver.getId()))
                .thenReturn(List.of());

        DriverKycReviewDecisionRequest request = approvedDecision();

        kycReviewService.reviewDocument(
                driver.getId(), document.getId(), request);

        assertEquals(DriverDocumentStatus.APPROVED, document.getStatus());
        assertEquals(null, document.getRejectionReason());
        verify(documentRepository).save(document);
    }

    @Test
    void shouldRejectDocumentAndTrimRejectionReason() {
        Driver driver = createDriver(false);
        DriverDocument document = approvedDocument(
                driver, DriverDocumentType.RC);
        document.setStatus(DriverDocumentStatus.UPLOADED);

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findById(document.getId()))
                .thenReturn(Optional.of(document));
        when(documentRepository.findAllByDriverId(driver.getId()))
                .thenReturn(List.of());

        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setApproved(false);
        request.setReason("  RC details are unclear.  ");

        kycReviewService.reviewDocument(
                driver.getId(), document.getId(), request);

        assertEquals(DriverDocumentStatus.REJECTED, document.getStatus());
        assertEquals("RC details are unclear.", document.getRejectionReason());
        verify(documentRepository).save(document);
    }

    @Test
    void shouldNotAllowReviewOfDocumentOwnedByAnotherDriver() {
        Driver driver = createDriver(false);
        DriverDocument document = approvedDocument(
                driver, DriverDocumentType.LICENCE);
        document.setDriverId(UUID.randomUUID());

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findById(document.getId()))
                .thenReturn(Optional.of(document));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), document.getId(), approvedDecision()));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(documentRepository, org.mockito.Mockito.never())
                .save(document);
    }

    @Test
    void shouldRejectReviewOfDocumentAlreadyMarkedExpired() {
        Driver driver = createDriver(false);
        DriverDocument document = approvedDocument(
                driver, DriverDocumentType.AADHAAR);
        document.setStatus(DriverDocumentStatus.EXPIRED);

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findById(document.getId()))
                .thenReturn(Optional.of(document));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), document.getId(), approvedDecision()));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(documentRepository, org.mockito.Mockito.never())
                .save(document);
    }

    @Test
    void shouldRejectReviewOfDocumentWithVerificationFailure() {
        Driver driver = createDriver(false);
        DriverDocument document = approvedDocument(
                driver, DriverDocumentType.PAN);
        document.setStatus(DriverDocumentStatus.VERIFICATION_FAILED);

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findById(document.getId()))
                .thenReturn(Optional.of(document));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), document.getId(), approvedDecision()));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(documentRepository, org.mockito.Mockito.never())
                .save(document);
    }

    @Test
    void shouldRejectNullDocumentReviewRequestBeforeRepositoryAccess() {
        Driver driver = createDriver(false);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), UUID.randomUUID(), null));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository,
                selfieRepository, personalDetailsRepository);
    }

    @Test
    void shouldRejectDocumentReviewWithoutApprovalDecision() {
        Driver driver = createDriver(false);
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), UUID.randomUUID(), request));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository);
    }

    @Test
    void shouldRejectDocumentRejectionWithBlankReason() {
        Driver driver = createDriver(false);
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setApproved(false);
        request.setReason("   ");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), UUID.randomUUID(), request));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository);
    }

    @Test
    void shouldRejectDocumentRejectionReasonLongerThan500Characters() {
        Driver driver = createDriver(false);
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setApproved(false);
        request.setReason("x".repeat(501));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), UUID.randomUUID(), request));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository);
    }


    // APPLICATION RETRIEVAL AND FINAL-DECISION VALIDATION

    @Test
    void shouldReturnPendingApplicationsInRepositoryOrder() {
        Driver first = createDriver(false);
        Driver second = createDriver(true);

        when(driverRepository.findAllByVerificationStatusOrderByCreatedAtAsc(
                VerificationStatus.UNDER_REVIEW))
                .thenReturn(List.of(first, second));
        when(documentRepository.findAllByDriverId(first.getId()))
                .thenReturn(List.of());
        when(documentRepository.findAllByDriverId(second.getId()))
                .thenReturn(List.of());

        List<DriverKycReviewResponse> result =
                kycReviewService.getPendingApplications();

        assertEquals(2, result.size());
        assertEquals(first.getId(), result.get(0).driverId());
        assertEquals(second.getId(), result.get(1).driverId());
        verify(driverRepository)
                .findAllByVerificationStatusOrderByCreatedAtAsc(
                        VerificationStatus.UNDER_REVIEW);
    }

    @Test
    void shouldReturnIndividualApplication() {
        Driver driver = createDriver(false);

        when(driverRepository.findById(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findAllByDriverId(driver.getId()))
                .thenReturn(List.of());

        DriverKycReviewResponse result =
                kycReviewService.getApplication(driver.getId());

        assertEquals(driver.getId(), result.driverId());
        assertEquals(VerificationStatus.UNDER_REVIEW,
                result.verificationStatus());
        verify(driverRepository).findById(driver.getId());
    }

    @Test
    void shouldReturnNotFoundForMissingApplication() {
        UUID missingDriverId = UUID.randomUUID();
        when(driverRepository.findById(missingDriverId))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.getApplication(missingDriverId));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(documentRepository,
                org.mockito.Mockito.never()).findAllByDriverId(missingDriverId);
    }

    @Test
    void shouldRejectDocumentReviewWhenApplicationIsNotUnderReview() {
        Driver driver = createDriver(false);
        driver.setVerificationStatus(VerificationStatus.APPROVED);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> {
                    when(driverRepository.findByIdForUpdate(driver.getId()))
                            .thenReturn(Optional.of(driver));
                    kycReviewService.reviewDocument(
                            driver.getId(),
                            UUID.randomUUID(),
                            approvedDecision());
                });

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(documentRepository,
                org.mockito.Mockito.never()).findById(
                        org.mockito.ArgumentMatchers.any());
    }

    @Test
    void shouldReturnNotFoundWhenReviewedDocumentDoesNotExist() {
        Driver driver = createDriver(false);
        UUID documentId = UUID.randomUUID();

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findById(documentId))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        driver.getId(), documentId, approvedDecision()));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(documentRepository,
                org.mockito.Mockito.never()).save(
                        org.mockito.ArgumentMatchers.any());
    }

    @Test
    void shouldRejectNullFinalDecisionRequest() {
        Driver driver = createDriver(false);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(), null));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository,
                selfieRepository, personalDetailsRepository);
    }

    @Test
    void shouldRejectFinalDecisionWithoutApprovalValue() {
        Driver driver = createDriver(false);
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(), request));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository,
                selfieRepository, personalDetailsRepository);
    }

    @Test
    void shouldRejectFinalApplicationRejectionWithBlankReason() {
        Driver driver = createDriver(false);
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setApproved(false);
        request.setReason("   ");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(), request));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository,
                selfieRepository, personalDetailsRepository);
    }

    @Test
    void shouldRejectFinalApplicationRejectionReasonLongerThan500Characters() {
        Driver driver = createDriver(false);
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setApproved(false);
        request.setReason("x".repeat(501));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(), request));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository,
                selfieRepository, personalDetailsRepository);
    }

    @Test
    void shouldRejectFinalApprovalWhenMandatoryDocumentIsMissing() {
        Driver driver = createDriver(false);

        mockDriverAndDocuments(
                driver,
                approvedDocument(driver, DriverDocumentType.AADHAAR),
                approvedDocument(driver, DriverDocumentType.RC));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(), approvedDecision()));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertEquals(VerificationStatus.UNDER_REVIEW,
                driver.getVerificationStatus());
        org.mockito.Mockito.verifyNoInteractions(
                selfieRepository, personalDetailsRepository);
    }


    // ADDITIONAL KYC REVIEW EDGE CASES

    @Test
    void shouldReturnEmptyListWhenNoApplicationsArePending() {
        when(driverRepository.findAllByVerificationStatusOrderByCreatedAtAsc(
                VerificationStatus.UNDER_REVIEW))
                .thenReturn(List.of());

        List<DriverKycReviewResponse> result =
                kycReviewService.getPendingApplications();

        assertNotNull(result);
        assertEquals(0, result.size());
        verify(driverRepository)
                .findAllByVerificationStatusOrderByCreatedAtAsc(
                        VerificationStatus.UNDER_REVIEW);
    }

    @Test
    void shouldRejectNullDriverIdWhenRetrievingApplication() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.getApplication(null));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository);
    }

    @Test
    void shouldReturnNotFoundWhenDriverDoesNotExistForDocumentReview() {
        UUID missingDriverId = UUID.randomUUID();

        when(driverRepository.findByIdForUpdate(missingDriverId))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.reviewDocument(
                        missingDriverId,
                        UUID.randomUUID(),
                        approvedDecision()));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(documentRepository);
    }

    @Test
    void shouldRejectFinalDecisionWhenApplicationIsNotUnderReview() {
        Driver driver = createDriver(false);
        driver.setVerificationStatus(VerificationStatus.REJECTED);

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        driver.getId(), approvedDecision()));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(documentRepository,
                org.mockito.Mockito.never()).findAllByDriverId(driver.getId());
        verify(driverRepository,
                org.mockito.Mockito.never()).save(driver);
    }

    @Test
    void shouldTrimFinalApplicationRejectionReason() {
        Driver driver = createDriver(false);

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));
        when(documentRepository.findAllByDriverId(driver.getId()))
                .thenReturn(List.of());

        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();
        request.setApproved(false);
        request.setReason("  KYC details could not be verified.  ");

        DriverKycReviewResponse result =
                kycReviewService.decideApplication(driver.getId(), request);

        assertEquals(VerificationStatus.REJECTED,
                result.verificationStatus());
        assertEquals("KYC details could not be verified.",
                result.lastKycRejectionReason());
        assertNotNull(result.lastKycRejectedAt());
        verify(driverRepository).save(driver);
    }

    @Test
    void shouldRejectNullDriverIdForFinalDecision() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> kycReviewService.decideApplication(
                        null, approvedDecision()));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        org.mockito.Mockito.verifyNoInteractions(
                driverRepository, documentRepository,
                selfieRepository, personalDetailsRepository);
    }

    private Driver createDriver(boolean trainingCompleted) {
        Driver driver = new Driver();

        driver.setId(UUID.randomUUID());
        driver.setUserId(UUID.randomUUID());
        driver.setLicenseNumber("AP0120267654321");
        driver.setDriverStatus(DriverStatus.INACTIVE);
        driver.setVerificationStatus(VerificationStatus.UNDER_REVIEW);
        driver.setTrainingCompleted(trainingCompleted);

        return driver;
    }

    private void mockDriverAndApprovedDocuments(Driver driver) {
        mockDriverAndDocuments(
                driver,
                approvedDocument(driver, DriverDocumentType.AADHAAR),
                approvedDocument(driver, DriverDocumentType.PAN),
                approvedDocument(driver, DriverDocumentType.LICENCE),
                approvedDocument(driver, DriverDocumentType.RC)
        );
        mockApprovedSelfie(driver);
    }

    private void mockDriverAndDocuments(
            Driver driver,
            DriverDocument... documents) {

        when(driverRepository.findByIdForUpdate(driver.getId()))
                .thenReturn(Optional.of(driver));

        when(documentRepository.findAllByDriverId(driver.getId()))
                .thenReturn(List.of(documents));

    }

    private void mockApprovedSelfie(Driver driver) {
        DriverSelfie selfie = new DriverSelfie();
        selfie.setDriverId(driver.getId());
        selfie.setStorageKey("private/driver-selfies/test.jpg");
        selfie.setContentType("image/jpeg");

        when(selfieRepository.findByDriverId(driver.getId()))
                .thenReturn(Optional.of(selfie));
    }

    private DriverDocument approvedDocument(
            Driver driver,
            DriverDocumentType documentType) {

        DriverDocument document = new DriverDocument();

        document.setId(UUID.randomUUID());
        document.setDriverId(driver.getId());
        document.setDocumentType(documentType);
        document.setStatus(DriverDocumentStatus.APPROVED);

        return document;
    }

    private DriverDocument createExpiredDocument(
            Driver driver,
            DriverDocumentType documentType) {

        DriverDocument document = new DriverDocument();

        document.setId(UUID.randomUUID());
        document.setDriverId(driver.getId());
        document.setDocumentType(documentType);
        document.setStatus(DriverDocumentStatus.APPROVED);
        document.setExpiryDate(LocalDate.now().minusDays(1));

        return document;
    }

    private DriverKycReviewDecisionRequest approvedDecision() {
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();

        request.setApproved(true);

        return request;
    }
}
