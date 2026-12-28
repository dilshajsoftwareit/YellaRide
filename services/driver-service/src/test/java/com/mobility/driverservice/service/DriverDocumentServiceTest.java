package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverDocumentRequest;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.repository.DriverDocumentRepository;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.service.PrivateDocumentStorageService.StoredDocument;

@ExtendWith(MockitoExtension.class)
class DriverDocumentServiceTest {

    private static final UUID DRIVER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final String OLD_KEY =
            "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.pdf";

    private static final String NEW_KEY =
            "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf";

    @Mock
    private DriverDocumentRepository documentRepository;

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private PrivateDocumentStorageService storageService;

    @Mock
    private PayoutEncryptionService encryptionService;

    @InjectMocks
    private DriverDocumentService documentService;

    @BeforeEach
    void setUp() {
        TransactionSynchronizationManager.initSynchronization();
    }

    @AfterEach
    void tearDown() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    private Driver driver(VerificationStatus status) {
        Driver driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setVerificationStatus(status);
        return driver;
    }

    private MockMultipartFile pdfFile() {
        return new MockMultipartFile(
                "file",
                "licence.pdf",
                "application/pdf",
                new byte[]{'%', 'P', 'D', 'F', '-', 1, 2, 3}
        );
    }

    private DriverDocumentRequest request(String type) {
        DriverDocumentRequest request = new DriverDocumentRequest();
        request.setType(type);
        request.setFile(pdfFile());
        return request;
    }

    private StoredDocument stored(String key) {
        return new StoredDocument(
                key,
                "application/pdf",
                "licence.pdf"
        );
    }

    private DriverDocument existingDocument(String key) {
        DriverDocument document = new DriverDocument();
        document.setId(UUID.randomUUID());
        document.setDriverId(DRIVER_ID);
        document.setDocumentType(DriverDocumentType.LICENCE);
        document.setStorageKey(key);
        document.setOriginalFileName("old-licence.pdf");
        document.setContentType("application/pdf");
        document.setStatus(DriverDocumentStatus.REJECTED);
        document.setRejectionReason("Previous document rejected");
        return document;
    }

    private void mockDriver(VerificationStatus status) {
        when(driverRepository.findByIdForUpdate(DRIVER_ID))
                .thenReturn(Optional.of(driver(status)));
    }

    private void completeTransaction(int status) {
        List<TransactionSynchronization> synchronizations =
                TransactionSynchronizationManager.getSynchronizations();

        if (status == TransactionSynchronization.STATUS_COMMITTED) {
            synchronizations.forEach(
                    TransactionSynchronization::afterCommit
            );
        }

        synchronizations.forEach(
                synchronization -> synchronization.afterCompletion(status)
        );
    }

    private void assertUploadStatus(
            HttpStatus expected,
            org.junit.jupiter.api.function.Executable action) {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                action
        );

        assertEquals(expected, exception.getStatusCode());
    }

    @Test
    void shouldRejectNullDriverId() {
        assertUploadStatus(
                HttpStatus.BAD_REQUEST,
                () -> documentService.uploadDocument(
                        null,
                        request("licence")
                )
        );

        verifyNoInteractions(
                driverRepository,
                documentRepository,
                storageService
        );
    }

    @Test
    void shouldReturnNotFoundWhenDriverDoesNotExist() {
        when(driverRepository.findByIdForUpdate(DRIVER_ID))
                .thenReturn(Optional.empty());

        assertUploadStatus(
                HttpStatus.NOT_FOUND,
                () -> documentService.uploadDocument(
                        DRIVER_ID,
                        request("licence")
                )
        );

        verify(storageService, never()).store(any());
    }

    @Test
    void shouldRejectDocumentChangesWhenKycIsUnderReviewOrApproved() {
        for (VerificationStatus status : List.of(
                VerificationStatus.UNDER_REVIEW,
                VerificationStatus.APPROVED)) {

            when(driverRepository.findByIdForUpdate(DRIVER_ID))
                    .thenReturn(Optional.of(driver(status)));

            assertUploadStatus(
                    HttpStatus.CONFLICT,
                    () -> documentService.uploadDocument(
                            DRIVER_ID,
                            request("licence")
                    )
            );
        }

        verify(storageService, never()).store(any());
        verify(documentRepository, never()).save(any());
    }

    @Test
    void shouldRejectNullRequest() {
        mockDriver(VerificationStatus.PENDING);

        assertUploadStatus(
                HttpStatus.BAD_REQUEST,
                () -> documentService.uploadDocument(DRIVER_ID, null)
        );

        verify(storageService, never()).store(any());
    }

    @Test
    void shouldRejectRequestWithoutFile() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocumentRequest request = new DriverDocumentRequest();
        request.setType("licence");

        assertUploadStatus(
                HttpStatus.BAD_REQUEST,
                () -> documentService.uploadDocument(DRIVER_ID, request)
        );

        verify(storageService, never()).store(any());
    }

    @Test
    void shouldRejectEmptyFile() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocumentRequest request = new DriverDocumentRequest();
        request.setType("licence");
        request.setFile(new MockMultipartFile(
                "file", "empty.pdf", "application/pdf", new byte[0]));

        assertUploadStatus(
                HttpStatus.BAD_REQUEST,
                () -> documentService.uploadDocument(DRIVER_ID, request)
        );

        verify(storageService, never()).store(any());
    }

    @Test
    void shouldRejectInvalidDocumentType() {
        mockDriver(VerificationStatus.PENDING);

        assertUploadStatus(
                HttpStatus.BAD_REQUEST,
                () -> documentService.uploadDocument(
                        DRIVER_ID,
                        request("passport")
                )
        );

        verify(storageService, never()).store(any());
    }

    @Test
    void shouldUploadNewDocumentForPendingDriver() {
        mockDriver(VerificationStatus.PENDING);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.empty());

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverDocument saved = documentService.uploadDocument(
                DRIVER_ID,
                request(" LICENCE ")
        );

        assertNotNull(saved);
        assertEquals(DRIVER_ID, saved.getDriverId());
        assertEquals(DriverDocumentType.LICENCE, saved.getDocumentType());
        assertEquals(NEW_KEY, saved.getStorageKey());
        assertEquals("licence.pdf", saved.getOriginalFileName());
        assertEquals("application/pdf", saved.getContentType());
        assertEquals(DriverDocumentStatus.UPLOADED, saved.getStatus());
        assertNull(saved.getRejectionReason());

        completeTransaction(TransactionSynchronization.STATUS_COMMITTED);

        verify(storageService, never()).delete(any());
    }

    @Test
    void shouldAllowUploadForRejectedDriver() {
        mockDriver(VerificationStatus.REJECTED);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.PAN))
                .thenReturn(Optional.empty());

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverDocument saved = documentService.uploadDocument(
                DRIVER_ID,
                request("pan")
        );

        assertEquals(DriverDocumentType.PAN, saved.getDocumentType());
        assertEquals(DriverDocumentStatus.UPLOADED, saved.getStatus());
    }

    @Test
    void shouldEncryptTrimmedDocumentNumberAndNormalizeIssuingState() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocumentRequest request = request("licence");
        request.setDocumentNumber("  DL1234567890  ");
        request.setIssuingState("  Andhra Pradesh  ");

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.empty());

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(encryptionService.encrypt("DL1234567890"))
                .thenReturn("encrypted-document-number");

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverDocument saved = documentService.uploadDocument(
                DRIVER_ID,
                request
        );

        assertEquals(
                "encrypted-document-number",
                saved.getDocumentNumberEncrypted()
        );
        assertEquals("Andhra Pradesh", saved.getIssuingState());

        verify(encryptionService).encrypt("DL1234567890");
    }

    @Test
    void shouldClearOptionalDocumentNumberAndIssuingStateWhenNotProvided() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocument existing = existingDocument(OLD_KEY);
        existing.setDocumentNumberEncrypted("old-encrypted-number");
        existing.setIssuingState("Old State");

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.of(existing));

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverDocumentRequest request = request("licence");

        DriverDocument saved = documentService.uploadDocument(
                DRIVER_ID,
                request
        );

        assertNull(saved.getDocumentNumberEncrypted());
        assertNull(saved.getIssuingState());

        verify(encryptionService, never()).encrypt(anyString());
    }

    @Test
    void shouldMarkDocumentExpiredWhenExpiryDateIsInThePast() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocumentRequest request = request("licence");
        request.setExpiryDate(LocalDate.now().minusDays(1));

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.empty());

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverDocument saved = documentService.uploadDocument(
                DRIVER_ID,
                request
        );

        assertEquals(DriverDocumentStatus.EXPIRED, saved.getStatus());
        assertEquals(request.getExpiryDate(), saved.getExpiryDate());
    }

    @Test
    void shouldMarkDocumentUploadedWhenExpiryDateIsTodayOrFuture() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocumentRequest request = request("licence");
        request.setExpiryDate(LocalDate.now());

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.empty());

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverDocument saved = documentService.uploadDocument(
                DRIVER_ID,
                request
        );

        assertEquals(DriverDocumentStatus.UPLOADED, saved.getStatus());
    }

    @Test
    void shouldReplaceExistingDocumentAndDeleteOldFileAfterCommit() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocument existing = existingDocument(OLD_KEY);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.of(existing));

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverDocument saved = documentService.uploadDocument(
                DRIVER_ID,
                request("licence")
        );

        assertEquals(NEW_KEY, saved.getStorageKey());

        verify(storageService, never()).delete(OLD_KEY);
        verify(storageService, never()).delete(NEW_KEY);

        completeTransaction(TransactionSynchronization.STATUS_COMMITTED);

        verify(storageService).delete(OLD_KEY);
        verify(storageService, never()).delete(NEW_KEY);
    }

    @Test
    void shouldDeleteNewFileAndPreserveOldFileAfterRollback() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocument existing = existingDocument(OLD_KEY);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.of(existing));

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        documentService.uploadDocument(DRIVER_ID, request("licence"));

        completeTransaction(TransactionSynchronization.STATUS_ROLLED_BACK);

        verify(storageService).delete(NEW_KEY);
        verify(storageService, never()).delete(OLD_KEY);
    }

    @Test
    void shouldDeleteNewFileWhenRepositorySaveFails() {
        mockDriver(VerificationStatus.PENDING);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.empty());

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenThrow(new IllegalStateException("Database save failed"));

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> documentService.uploadDocument(
                        DRIVER_ID,
                        request("licence")
                )
        );

        assertEquals("Database save failed", exception.getMessage());
        verify(storageService).delete(NEW_KEY);
    }

    @Test
    void shouldDeleteNewFileWhenTransactionSynchronizationIsUnavailable() {
        mockDriver(VerificationStatus.PENDING);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.empty());

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        TransactionSynchronizationManager.clearSynchronization();

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> documentService.uploadDocument(
                        DRIVER_ID,
                        request("licence")
                )
        );

        assertEquals(
                "Database transaction synchronization is unavailable.",
                exception.getMessage()
        );

        verify(storageService).delete(NEW_KEY);
    }

    @Test
    void shouldNotPropagateOldFileCleanupFailureAfterCommit() {
        mockDriver(VerificationStatus.PENDING);

        DriverDocument existing = existingDocument(OLD_KEY);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.of(existing));

        when(storageService.store(any()))
                .thenReturn(stored(NEW_KEY));

        when(documentRepository.save(any(DriverDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        doThrow(new IllegalStateException("Storage cleanup failed"))
                .when(storageService).delete(OLD_KEY);

        assertDoesNotThrow(() ->
                documentService.uploadDocument(
                        DRIVER_ID,
                        request("licence")
                )
        );

        assertDoesNotThrow(() ->
                completeTransaction(TransactionSynchronization.STATUS_COMMITTED)
        );

        verify(storageService).delete(OLD_KEY);
    }

    @Test
    void shouldReturnAllDocumentsForDriver() {
        DriverDocument document = existingDocument(OLD_KEY);

        when(documentRepository.findAllByDriverId(DRIVER_ID))
                .thenReturn(List.of(document));

        List<DriverDocument> documents =
                documentService.getDocuments(DRIVER_ID);

        assertEquals(1, documents.size());
        assertEquals(document, documents.get(0));
        verify(documentRepository).findAllByDriverId(DRIVER_ID);
    }

    @Test
    void shouldRejectNullDriverIdWhenListingDocuments() {
        assertThrows(
                IllegalArgumentException.class,
                () -> documentService.getDocuments(null)
        );

        verifyNoInteractions(documentRepository);
    }

    @Test
    void shouldReturnRequestedDocument() {
        DriverDocument document = existingDocument(OLD_KEY);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.of(document));

        DriverDocument result = documentService.getDocument(
                DRIVER_ID,
                DriverDocumentType.LICENCE
        );

        assertEquals(document, result);
    }

    @Test
    void shouldRejectNullArgumentsWhenRetrievingDocument() {
        assertThrows(
                IllegalArgumentException.class,
                () -> documentService.getDocument(
                        null,
                        DriverDocumentType.LICENCE
                )
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> documentService.getDocument(
                        DRIVER_ID,
                        null
                )
        );

        verifyNoInteractions(documentRepository);
    }

    @Test
    void shouldReturnNotFoundWhenRequestedDocumentDoesNotExist() {
        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.empty());

        assertUploadStatus(
                HttpStatus.NOT_FOUND,
                () -> documentService.getDocument(
                        DRIVER_ID,
                        DriverDocumentType.LICENCE
                )
        );
    }

    @Test
    void shouldReturnDocumentFileContentAndMetadata() {
        byte[] content = new byte[]{1, 2, 3, 4};
        DriverDocument document = existingDocument(OLD_KEY);

        when(documentRepository.findByDriverIdAndDocumentType(
                DRIVER_ID,
                DriverDocumentType.LICENCE))
                .thenReturn(Optional.of(document));

        when(storageService.read(OLD_KEY))
                .thenReturn(content);

        DriverDocumentService.DocumentFile result =
                documentService.getDocumentFile(
                        DRIVER_ID,
                        DriverDocumentType.LICENCE
                );

        assertArrayEquals(content, result.content());
        assertEquals("application/pdf", result.contentType());
        assertEquals("old-licence.pdf", result.originalFileName());

        verify(storageService).read(OLD_KEY);
    }
}
