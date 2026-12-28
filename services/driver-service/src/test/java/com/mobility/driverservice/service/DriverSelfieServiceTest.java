package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.time.OffsetDateTime;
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

import com.mobility.driverservice.dto.DriverSelfieResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverSelfie;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.repository.DriverSelfieRepository;
import com.mobility.driverservice.service.PrivateDocumentStorageService.StoredDocument;

@ExtendWith(MockitoExtension.class)
class DriverSelfieServiceTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID DRIVER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverSelfieRepository selfieRepository;

    @Mock
    private PrivateDocumentStorageService storageService;

    @InjectMocks
    private DriverSelfieService selfieService;

    @BeforeEach
    void setUp() {
        TransactionSynchronizationManager.initSynchronization();

        lenient().when(driverRepository.findByIdForUpdate(DRIVER_ID))
                .thenAnswer(invocation ->
                        driverRepository.findByUserId(USER_ID));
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
        driver.setUserId(USER_ID);
        driver.setVerificationStatus(status);
        return driver;
    }

    private MockMultipartFile jpegFile() {
        return new MockMultipartFile(
                "selfie",
                "selfie.jpg",
                "image/jpeg",
                new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1}
        );
    }

    private StoredDocument stored(String key, String contentType) {
        return new StoredDocument(key, contentType, "selfie");
    }

    private DriverSelfie existingSelfie(String key, String contentType) {
        DriverSelfie selfie = new DriverSelfie();
        selfie.setDriverId(DRIVER_ID);
        selfie.setStorageKey(key);
        selfie.setContentType(contentType);
        return selfie;
    }

    private void assertUploadStatus(
            HttpStatus expectedStatus,
            org.junit.jupiter.api.function.Executable action) {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                action
        );

        assertEquals(expectedStatus, exception.getStatusCode());
    }

    private void completeTransaction(int status) {
        for (TransactionSynchronization synchronization :
                TransactionSynchronizationManager.getSynchronizations()) {
            synchronization.afterCompletion(status);
        }
    }

    @Test
    void uploadsNewSelfieForPendingDriver() {
        Driver driver = driver(VerificationStatus.PENDING);
        String newKey = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg";

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(storageService.store(any()))
                .thenReturn(stored(newKey, "image/jpeg"));
        when(selfieRepository.findByDriverId(DRIVER_ID))
                .thenReturn(Optional.empty());
        when(selfieRepository.save(any(DriverSelfie.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverSelfieResponse response =
                selfieService.uploadSelfie(USER_ID, jpegFile());

        assertNotNull(response);
        assertEquals("/api/v1/driver/selfie", response.getSelfieUri());

        verify(selfieRepository).save(argThat(selfie ->
                DRIVER_ID.equals(selfie.getDriverId())
                        && newKey.equals(selfie.getStorageKey())
                        && "image/jpeg".equals(selfie.getContentType())
        ));

        completeTransaction(TransactionSynchronization.STATUS_COMMITTED);
        verify(storageService, never()).delete(any());
    }

    @Test
    void allowsSelfieUploadForRejectedDriver() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.REJECTED)));
        when(storageService.store(any()))
                .thenReturn(stored(
                        "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg",
                        "image/jpeg"));
        when(selfieRepository.findByDriverId(DRIVER_ID))
                .thenReturn(Optional.empty());
        when(selfieRepository.save(any(DriverSelfie.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverSelfieResponse response =
                selfieService.uploadSelfie(USER_ID, jpegFile());

        assertEquals("/api/v1/driver/selfie", response.getSelfieUri());
        verify(selfieRepository).save(any(DriverSelfie.class));
    }

    @Test
    void rejectsSelfieUploadWhenKycIsNotPendingOrRejected() {
        VerificationStatus blockedStatus =
                java.util.Arrays.stream(VerificationStatus.values())
                        .filter(status ->
                                status != VerificationStatus.PENDING
                                && status != VerificationStatus.REJECTED)
                        .findFirst()
                        .orElseThrow();

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(blockedStatus)));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> selfieService.uploadSelfie(USER_ID, jpegFile()));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(storageService, never()).store(any());
        verify(selfieRepository, never()).save(any());
    }

    @Test
    void throwsWhenDriverDoesNotExist() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> selfieService.uploadSelfie(USER_ID, jpegFile()));

        verify(storageService, never()).store(any());
        verify(selfieRepository, never()).save(any());
    }

    @Test
    void rejectsNullSelfieFile() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));

        assertUploadStatus(
                HttpStatus.BAD_REQUEST,
                () -> selfieService.uploadSelfie(USER_ID, null));

        verify(storageService, never()).store(any());
    }

    @Test
    void rejectsEmptySelfieFile() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));

        MockMultipartFile emptyFile = new MockMultipartFile(
                "selfie", "empty.jpg", "image/jpeg", new byte[0]);

        assertUploadStatus(
                HttpStatus.BAD_REQUEST,
                () -> selfieService.uploadSelfie(USER_ID, emptyFile));

        verify(storageService, never()).store(any());
    }

    @Test
    void deletesStoredFileWhenStorageReturnsUnsupportedContentType() {
        String newKey = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf";

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));
        when(storageService.store(any()))
                .thenReturn(stored(newKey, "application/pdf"));

        assertUploadStatus(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                () -> selfieService.uploadSelfie(USER_ID, jpegFile()));

        verify(storageService).delete(newKey);
        verify(selfieRepository, never()).save(any());
    }

    @Test
    void replacesExistingSelfieAndDeletesOldFileAfterCommit() {
        String oldKey = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.jpg";
        String newKey = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg";

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));
        when(storageService.store(any()))
                .thenReturn(stored(newKey, "image/jpeg"));
        when(selfieRepository.findByDriverId(DRIVER_ID))
                .thenReturn(Optional.of(existingSelfie(oldKey, "image/jpeg")));
        when(selfieRepository.save(any(DriverSelfie.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        selfieService.uploadSelfie(USER_ID, jpegFile());

        verify(selfieRepository).save(argThat(selfie ->
                newKey.equals(selfie.getStorageKey())
                        && DRIVER_ID.equals(selfie.getDriverId())
        ));

        verify(storageService, never()).delete(oldKey);
        verify(storageService, never()).delete(newKey);

        completeTransaction(TransactionSynchronization.STATUS_COMMITTED);

        verify(storageService).delete(oldKey);
        verify(storageService, never()).delete(newKey);
    }

    @Test
    void deletesNewFileAndPreservesOldFileAfterRollback() {
        String oldKey = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.jpg";
        String newKey = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg";

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));
        when(storageService.store(any()))
                .thenReturn(stored(newKey, "image/jpeg"));
        when(selfieRepository.findByDriverId(DRIVER_ID))
                .thenReturn(Optional.of(existingSelfie(oldKey, "image/jpeg")));
        when(selfieRepository.save(any(DriverSelfie.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        selfieService.uploadSelfie(USER_ID, jpegFile());

        completeTransaction(TransactionSynchronization.STATUS_ROLLED_BACK);

        verify(storageService).delete(newKey);
        verify(storageService, never()).delete(oldKey);
    }

    @Test
    void deletesNewFileWhenTransactionSynchronizationIsInactive() {
        String newKey = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg";

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));
        when(storageService.store(any()))
                .thenReturn(stored(newKey, "image/jpeg"));

        TransactionSynchronizationManager.clearSynchronization();

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> selfieService.uploadSelfie(USER_ID, jpegFile()));

        assertEquals(
                "Transaction synchronization is not active.",
                exception.getMessage());

        verify(storageService).delete(newKey);
        verify(selfieRepository, never()).save(any());
    }

    @Test
    void retrievesExistingSelfieFile() {
        byte[] expectedContent = new byte[]{1, 2, 3, 4};
        String key = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg";

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));
        when(selfieRepository.findByDriverId(DRIVER_ID))
                .thenReturn(Optional.of(existingSelfie(key, "image/jpeg")));
        when(storageService.read(key)).thenReturn(expectedContent);

        DriverSelfieService.SelfieFile result =
                selfieService.getSelfieFile(USER_ID);

        assertArrayEquals(expectedContent, result.content());
        assertEquals("image/jpeg", result.contentType());
        verify(storageService).read(key);
    }

    @Test
    void throwsNotFoundWhenSelfieDoesNotExist() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver(VerificationStatus.PENDING)));
        when(selfieRepository.findByDriverId(DRIVER_ID))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> selfieService.getSelfieFile(USER_ID));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(storageService, never()).read(any());
    }

    @Test
    void throwsWhenDriverDoesNotExistDuringRetrieval() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> selfieService.getSelfieFile(USER_ID));

        verify(selfieRepository, never()).findByDriverId(any());
        verify(storageService, never()).read(any());
    }
}
