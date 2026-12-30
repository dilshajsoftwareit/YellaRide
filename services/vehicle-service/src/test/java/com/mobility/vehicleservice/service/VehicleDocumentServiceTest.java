package com.mobility.vehicleservice.service;

import java.io.IOException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;
import com.mobility.vehicleservice.mapper.VehicleDocumentMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;
import com.mobility.vehicleservice.storage.S3VehicleDocumentStorageService;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator.ValidatedDocumentFile;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class VehicleDocumentServiceTest {

    private final UUID vehicleId = UUID.randomUUID();
    private final UUID documentId = UUID.randomUUID();
    private final UUID ownerId = UUID.randomUUID();

    @Mock
    private VehicleDocumentRepository documentRepository;

    @Mock
    private VehicleRepository vehicleRepository;

    @Mock
    private VehicleDocumentMapper documentMapper;

    @Mock
    private AuthenticatedDriverProvider authenticatedDriverProvider;

    @Mock
    private VehicleDocumentFileValidator fileValidator;

    @Mock
    private S3VehicleDocumentStorageService storageService;

    @InjectMocks
    private VehicleDocumentService vehicleDocumentService;

    private Vehicle vehicle;
    private MockMultipartFile validPdf;
    private ValidatedDocumentFile validatedFile;
    private S3VehicleDocumentStorageService.StoredDocumentObject storedObject;

    @BeforeEach
    void setUp() throws IOException {

        TransactionSynchronizationManager.initSynchronization();

        vehicle = mock(Vehicle.class);

        validPdf = new MockMultipartFile(
                "file",
                "aadhaar.pdf",
                "application/pdf",
                new byte[] {
                        0x25, 0x50, 0x44, 0x46, 0x2D,
                        0x31, 0x2E, 0x37
                });

        validatedFile = new ValidatedDocumentFile(
                validPdf.getBytes(),
                "application/pdf",
                "pdf",
                validPdf.getSize(),
                "aadhaar.pdf",
                "test-sha256-checksum");

        storedObject =
                new S3VehicleDocumentStorageService.StoredDocumentObject(
                        "S3_COMPATIBLE",
                        "yellaride-private-documents",
                        "vehicle-documents/" + vehicleId + "/test-file.pdf");

        when(authenticatedDriverProvider.isAdminOrOperations())
                .thenReturn(true);

        when(vehicleRepository.findById(vehicleId))
                .thenReturn(Optional.of(vehicle));

        when(fileValidator.validate(validPdf))
                .thenReturn(validatedFile);

        when(storageService.upload(vehicleId, validatedFile))
                .thenReturn(storedObject);

        when(storageService.getBucket())
                .thenReturn("yellaride-private-documents");
    }

    @AfterEach
    void tearDown() {

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void shouldUploadDocumentBeforeSavingDatabaseRecord() {

        when(authenticatedDriverProvider.isDriver()).thenReturn(true);
        when(authenticatedDriverProvider.requireDriverId()).thenReturn(ownerId);
        when(vehicle.getDriverId()).thenReturn(ownerId);

        when(documentRepository
                .existsByVehicleIdAndDocumentTypeAndDocumentNumber(
                        vehicleId,
                        DocumentType.AADHAAR,
                        "AADHAAR1234"))
                .thenReturn(false);

        when(documentRepository.saveAndFlush(any(VehicleDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        vehicleDocumentService.submitDocument(
                vehicleId,
                DocumentType.AADHAAR,
                " aadhaar1234 ",
                null,
                null,
                validPdf);

        InOrder order = inOrder(storageService, documentRepository);

        order.verify(storageService)
                .upload(vehicleId, validatedFile);

        ArgumentCaptor<VehicleDocument> documentCaptor =
                ArgumentCaptor.forClass(VehicleDocument.class);

        order.verify(documentRepository)
                .saveAndFlush(documentCaptor.capture());

        VehicleDocument savedDocument = documentCaptor.getValue();

        assertEquals(vehicleId, savedDocument.getVehicleId());
        assertEquals(DocumentType.AADHAAR, savedDocument.getDocumentType());
        assertEquals("AADHAAR1234", savedDocument.getDocumentNumber());

        assertEquals(DocumentVerificationStatus.PENDING,
                savedDocument.getVerificationStatus());

        assertNull(savedDocument.getFileUrl());

        assertEquals("S3_COMPATIBLE",
                savedDocument.getStorageProvider());

        assertEquals("yellaride-private-documents",
                savedDocument.getStorageBucket());

        assertEquals(storedObject.objectKey(),
                savedDocument.getStorageKey());

        assertEquals("application/pdf",
                savedDocument.getContentType());

        assertEquals(validPdf.getSize(),
                savedDocument.getFileSizeBytes());

        assertEquals("aadhaar.pdf",
                savedDocument.getOriginalFileName());

        assertEquals("test-sha256-checksum",
                savedDocument.getChecksumSha256());
    }

    @Test
    void shouldRejectDuplicateDocumentBeforeUploading() {

        when(documentRepository
                .existsByVehicleIdAndDocumentTypeAndDocumentNumber(
                        vehicleId,
                        DocumentType.AADHAAR,
                        "AADHAAR1234"))
                .thenReturn(true);

        assertThrows(
                RuntimeException.class,
                () -> vehicleDocumentService.submitDocument(
                        vehicleId,
                        DocumentType.AADHAAR,
                        "AADHAAR1234",
                        null,
                        null,
                        validPdf));

        verify(storageService, never())
                .upload(any(), any());

        verify(documentRepository, never())
                .saveAndFlush(any());
    }

    @Test
    void shouldRejectUnauthorizedVehicleAccessBeforeUpload() {

        UUID anotherDriverId = UUID.randomUUID();

        when(authenticatedDriverProvider.isAdminOrOperations())
                .thenReturn(false);

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(anotherDriverId);

        when(vehicle.getDriverId()).thenReturn(ownerId);

        assertThrows(
                AccessDeniedException.class,
                () -> vehicleDocumentService.submitDocument(
                        vehicleId,
                        DocumentType.AADHAAR,
                        "AADHAAR1234",
                        null,
                        null,
                        validPdf));

        verify(fileValidator, never()).validate(any());
        verify(storageService, never()).upload(any(), any());
        verify(documentRepository, never()).saveAndFlush(any());
    }

    @Test
    void shouldNotSaveDatabaseRecordWhenStorageUploadFails() {

        when(documentRepository
                .existsByVehicleIdAndDocumentTypeAndDocumentNumber(
                        vehicleId,
                        DocumentType.AADHAAR,
                        "AADHAAR1234"))
                .thenReturn(false);

        when(storageService.upload(vehicleId, validatedFile))
                .thenThrow(new RuntimeException("Storage upload failed"));

        assertThrows(
                RuntimeException.class,
                () -> vehicleDocumentService.submitDocument(
                        vehicleId,
                        DocumentType.AADHAAR,
                        "AADHAAR1234",
                        null,
                        null,
                        validPdf));

        verify(documentRepository, never()).saveAndFlush(any());
    }

    @Test
    void shouldRejectDownloadOfLegacyDocument() {

        VehicleDocument legacyDocument = new VehicleDocument();

        legacyDocument.setVehicleId(vehicleId);
        legacyDocument.setFileUrl("https://legacy.example/document.pdf");
        legacyDocument.setStorageKey(null);

        when(documentRepository.findById(documentId))
                .thenReturn(Optional.of(legacyDocument));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> vehicleDocumentService.downloadDocument(documentId));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        verify(storageService, never()).download(anyString());
    }

    @Test
    void shouldRejectDownloadWhenBucketDoesNotMatchDocumentRecord() {

        VehicleDocument document = new VehicleDocument();

        document.setVehicleId(vehicleId);
        document.setStorageKey(
                "vehicle-documents/" + vehicleId + "/document.pdf");
        document.setStorageBucket("unexpected-bucket");

        when(documentRepository.findById(documentId))
                .thenReturn(Optional.of(document));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> vehicleDocumentService.downloadDocument(documentId));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        verify(storageService, never()).download(anyString());
    }

    @Test
    void shouldRejectUnauthorizedDocumentDownload() {

        UUID anotherDriverId = UUID.randomUUID();

        VehicleDocument document = new VehicleDocument();
        document.setVehicleId(vehicleId);
        document.setStorageKey(
                "vehicle-documents/" + vehicleId + "/document.pdf");
        document.setStorageBucket("yellaride-private-documents");

        when(documentRepository.findById(documentId))
                .thenReturn(Optional.of(document));

        when(authenticatedDriverProvider.isAdminOrOperations())
                .thenReturn(false);

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(anotherDriverId);

        when(vehicle.getDriverId()).thenReturn(ownerId);

        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> vehicleDocumentService.downloadDocument(documentId));

        assertNotNull(exception);

        verify(storageService, never()).download(anyString());
    }
}
