package com.mobility.vehicleservice.storage;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URL;
import java.util.UUID;

import com.mobility.vehicleservice.config.VehicleDocumentStorageProperties;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.AbortableInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;

@ExtendWith(MockitoExtension.class)
class S3VehicleDocumentStorageServiceTest {

    private static final String BUCKET = "test-private-bucket";
    private static final long MAX_FILE_SIZE = 5L * 1024 * 1024;
    private static final String VALID_KEY =
            "vehicle-documents/vehicle/file.pdf";

    @Mock
    private S3Client s3Client;

    @Mock
    private S3Presigner s3Presigner;

    @Mock
    private VehicleDocumentStorageProperties properties;

    private S3VehicleDocumentStorageService storage;

    @BeforeEach
    void setUp() {
        lenient().when(properties.getBucket()).thenReturn(BUCKET);
        lenient().when(properties.getMaxFileSizeBytes()).thenReturn(MAX_FILE_SIZE);

        storage = new S3VehicleDocumentStorageService(
                s3Client,
                s3Presigner,
                properties
        );
    }

    // Object key validation

    @Test
    void rejectsObjectKeyOutsideVehicleDocumentPrefix() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.inspect("other-folder/file.pdf")
        );
        verifyNoInteractions(s3Client);
    }

    @Test
    void rejectsPathTraversalObjectKey() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.delete(
                        "vehicle-documents/../private/file.pdf")
        );
        verifyNoInteractions(s3Client);
    }

    @Test
    void rejectsBlankObjectKey() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.inspect(" ")
        );
        verifyNoInteractions(s3Client);
    }

    @Test
    void rejectsObjectKeyContainingBackslash() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.download(
                        "vehicle-documents/vehicle\\file.pdf")
        );
        verifyNoInteractions(s3Client);
    }

    @Test
    void rejectsObjectKeyWithLeadingSlash() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.delete(
                        "/vehicle-documents/vehicle/file.pdf")
        );
        verifyNoInteractions(s3Client);
    }

    // Object inspection

    @Test
    void inspectReturnsValidObjectMetadata() {
        HeadObjectResponse response = HeadObjectResponse.builder()
                .contentLength(1024L)
                .contentType("application/pdf")
                .build();

        when(s3Client.headObject(any(HeadObjectRequest.class)))
                .thenReturn(response);

        HeadObjectResponse result = storage.inspect(VALID_KEY);

        assertEquals(1024L, result.contentLength());
        assertEquals("application/pdf", result.contentType());

        ArgumentCaptor<HeadObjectRequest> captor =
                ArgumentCaptor.forClass(HeadObjectRequest.class);

        verify(s3Client).headObject(captor.capture());
        assertEquals(BUCKET, captor.getValue().bucket());
        assertEquals(VALID_KEY, captor.getValue().key());
    }

    @Test
    void inspectRejectsNullContentLength() {
        when(s3Client.headObject(any(HeadObjectRequest.class)))
                .thenReturn(HeadObjectResponse.builder()
                        .contentType("application/pdf")
                        .build());

        assertThrows(
                IllegalArgumentException.class,
                () -> storage.inspect(VALID_KEY)
        );
    }

    @Test
    void inspectRejectsZeroContentLength() {
        when(s3Client.headObject(any(HeadObjectRequest.class)))
                .thenReturn(HeadObjectResponse.builder()
                        .contentLength(0L)
                        .build());

        assertThrows(
                IllegalArgumentException.class,
                () -> storage.inspect(VALID_KEY)
        );
    }

    @Test
    void inspectRejectsObjectLargerThanMaximum() {
        when(s3Client.headObject(any(HeadObjectRequest.class)))
                .thenReturn(HeadObjectResponse.builder()
                        .contentLength(MAX_FILE_SIZE + 1)
                        .build());

        assertThrows(
                IllegalArgumentException.class,
                () -> storage.inspect(VALID_KEY)
        );
    }

    @Test
    void inspectAcceptsObjectAtMaximumSize() {
        when(s3Client.headObject(any(HeadObjectRequest.class)))
                .thenReturn(HeadObjectResponse.builder()
                        .contentLength(MAX_FILE_SIZE)
                        .build());

        assertEquals(
                MAX_FILE_SIZE,
                storage.inspect(VALID_KEY).contentLength()
        );
    }

    @Test
    void inspectPropagatesS3Failure() {
        when(s3Client.headObject(any(HeadObjectRequest.class)))
                .thenThrow(new IllegalStateException("Storage unavailable"));

        assertThrows(
                IllegalStateException.class,
                () -> storage.inspect(VALID_KEY)
        );
    }

    // Direct upload

    @Test
    void uploadStoresObjectAndReturnsStorageDetails() {
        UUID vehicleId = UUID.randomUUID();
        byte[] bytes = "vehicle-document".getBytes();

        VehicleDocumentFileValidator.ValidatedDocumentFile file =
                new VehicleDocumentFileValidator.ValidatedDocumentFile(
                        bytes,
                        "application/pdf",
                        "pdf",
                        bytes.length,
                        "registration.pdf",
                        "test-sha256"
                );

        S3VehicleDocumentStorageService.StoredDocumentObject result =
                storage.upload(vehicleId, file);

        ArgumentCaptor<PutObjectRequest> requestCaptor =
                ArgumentCaptor.forClass(PutObjectRequest.class);

        verify(s3Client).putObject(
                requestCaptor.capture(),
                any(RequestBody.class)
        );

        PutObjectRequest request = requestCaptor.getValue();

        assertEquals(BUCKET, request.bucket());
        assertTrue(request.key().startsWith(
                "vehicle-documents/" + vehicleId + "/"));
        assertTrue(request.key().endsWith(".pdf"));
        assertEquals("application/pdf", request.contentType());
        assertEquals((long) bytes.length, request.contentLength());
        assertEquals("test-sha256", request.metadata().get("sha256"));

        assertEquals("S3_COMPATIBLE", result.storageProvider());
        assertEquals(BUCKET, result.bucket());
        assertEquals(request.key(), result.objectKey());
    }

    @Test
    void uploadRejectsNullVehicleId() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.upload(null, validDocumentFile())
        );
        verifyNoInteractions(s3Client);
    }

    @Test
    void uploadRejectsNullDocument() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.upload(UUID.randomUUID(), null)
        );
        verifyNoInteractions(s3Client);
    }

    @Test
    void uploadPropagatesS3Failure() {
        doThrow(new IllegalStateException("S3 upload failed"))
                .when(s3Client)
                .putObject(
                        any(PutObjectRequest.class),
                        any(RequestBody.class)
                );

        assertThrows(
                IllegalStateException.class,
                () -> storage.upload(
                        UUID.randomUUID(),
                        validDocumentFile())
        );
    }

    // Presigned upload

    @Test
    void createsPresignedUploadWithExpectedProperties() throws Exception {
        UUID vehicleId = UUID.randomUUID();

        PresignedPutObjectRequest presignedRequest =
                mock(PresignedPutObjectRequest.class);

        when(presignedRequest.url())
                .thenReturn(new URL("https://example.com/upload"));

        when(s3Presigner.presignPutObject(
                any(PutObjectPresignRequest.class)))
                .thenReturn(presignedRequest);

        S3VehicleDocumentStorageService.PresignedUploadTarget result =
                storage.createPresignedUpload(
                        vehicleId,
                        "application/pdf",
                        2048L,
                        "PDF"
                );

        ArgumentCaptor<PutObjectPresignRequest> captor =
                ArgumentCaptor.forClass(PutObjectPresignRequest.class);

        verify(s3Presigner).presignPutObject(captor.capture());

        PutObjectRequest putRequest =
                captor.getValue().putObjectRequest();

        assertEquals(BUCKET, putRequest.bucket());
        assertTrue(putRequest.key().startsWith(
                "vehicle-documents/" + vehicleId + "/"));
        assertTrue(putRequest.key().endsWith(".pdf"));
        assertEquals("application/pdf", putRequest.contentType());
        assertEquals(2048L, putRequest.contentLength());

        assertEquals("S3_COMPATIBLE", result.storageProvider());
        assertEquals(BUCKET, result.bucket());
        assertEquals(putRequest.key(), result.objectKey());
        assertEquals("https://example.com/upload", result.uploadUrl());
        assertEquals("application/pdf", result.contentType());
        assertEquals(2048L, result.expectedFileSizeBytes());
        assertEquals(600L, result.expiresInSeconds());
    }

    @Test
    void presignedUploadRejectsNullVehicleId() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.createPresignedUpload(
                        null, "application/pdf", 1024L, "pdf")
        );
        verifyNoInteractions(s3Presigner);
    }

    @Test
    void presignedUploadRejectsBlankContentType() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.createPresignedUpload(
                        UUID.randomUUID(), " ", 1024L, "pdf")
        );
        verifyNoInteractions(s3Presigner);
    }

    @Test
    void presignedUploadRejectsZeroFileSize() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.createPresignedUpload(
                        UUID.randomUUID(), "application/pdf", 0L, "pdf")
        );
        verifyNoInteractions(s3Presigner);
    }

    @Test
    void presignedUploadRejectsFileLargerThanMaximum() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.createPresignedUpload(
                        UUID.randomUUID(),
                        "application/pdf",
                        MAX_FILE_SIZE + 1,
                        "pdf")
        );
        verifyNoInteractions(s3Presigner);
    }

    @Test
    void presignedUploadRejectsInvalidExtension() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storage.createPresignedUpload(
                        UUID.randomUUID(),
                        "application/pdf",
                        1024L,
                        "pdf/../txt")
        );
        verifyNoInteractions(s3Presigner);
    }

    @Test
    void presignedUploadRejectsMissingPresigner() {
        S3VehicleDocumentStorageService withoutPresigner =
                new S3VehicleDocumentStorageService(
                        s3Client,
                        properties
                );

        assertThrows(
                IllegalStateException.class,
                () -> withoutPresigner.createPresignedUpload(
                        UUID.randomUUID(),
                        "application/pdf",
                        1024L,
                        "pdf")
        );
        verifyNoInteractions(s3Client);
    }

    // Download bytes

    @Test
    void downloadBytesReturnsStoredContent() throws Exception {
        byte[] expected = "vehicle-document".getBytes();

        when(s3Client.getObject(any(GetObjectRequest.class)))
                .thenReturn(responseStream(expected));

        byte[] actual = storage.downloadBytes(VALID_KEY);

        assertArrayEquals(expected, actual);

        ArgumentCaptor<GetObjectRequest> captor =
                ArgumentCaptor.forClass(GetObjectRequest.class);

        verify(s3Client).getObject(captor.capture());
        assertEquals(BUCKET, captor.getValue().bucket());
        assertEquals(VALID_KEY, captor.getValue().key());
    }

    @Test
    void downloadBytesRejectsEmptyObject() throws Exception {
        when(s3Client.getObject(any(GetObjectRequest.class)))
                .thenReturn(responseStream(new byte[0]));

        assertThrows(
                IllegalArgumentException.class,
                () -> storage.downloadBytes(VALID_KEY)
        );
    }

    @Test
    void downloadBytesRejectsOversizedObject() throws Exception {
        byte[] oversized =
                new byte[Math.toIntExact(MAX_FILE_SIZE + 1)];

        when(s3Client.getObject(any(GetObjectRequest.class)))
                .thenReturn(responseStream(oversized));

        assertThrows(
                IllegalArgumentException.class,
                () -> storage.downloadBytes(VALID_KEY)
        );
    }

    @Test
    void downloadBytesPropagatesS3Failure() {
        when(s3Client.getObject(any(GetObjectRequest.class)))
                .thenThrow(new IllegalStateException("S3 download failed"));

        assertThrows(
                IllegalStateException.class,
                () -> storage.downloadBytes(VALID_KEY)
        );
    }

    @Test
    void downloadBytesWrapsStreamReadFailure() throws Exception {
        @SuppressWarnings("unchecked")
        ResponseInputStream<GetObjectResponse> input =
                mock(ResponseInputStream.class);

        when(input.readNBytes(any(Integer.class)))
                .thenThrow(new IOException("Stream read failed"));

        when(s3Client.getObject(any(GetObjectRequest.class)))
                .thenReturn(input);

        IllegalStateException exception = assertThrows(
                IllegalStateException.class,
                () -> storage.downloadBytes(VALID_KEY)
        );

        assertInstanceOf(IOException.class, exception.getCause());
        verify(input).close();
    }

    // Streaming download

    @Test
    void downloadReturnsS3ResponseInputStream() throws Exception {
        ResponseInputStream<GetObjectResponse> expected =
                responseStream("document".getBytes());

        when(s3Client.getObject(any(GetObjectRequest.class)))
                .thenReturn(expected);

        ResponseInputStream<GetObjectResponse> actual =
                storage.download(VALID_KEY);

        assertSame(expected, actual);
        verify(s3Client).getObject(any(GetObjectRequest.class));
    }

    @Test
    void downloadPropagatesS3Failure() {
        when(s3Client.getObject(any(GetObjectRequest.class)))
                .thenThrow(new IllegalStateException("Download unavailable"));

        assertThrows(
                IllegalStateException.class,
                () -> storage.download(VALID_KEY)
        );
    }

    // Delete

    @Test
    void deleteSucceedsForValidObjectKey() {
        storage.delete(VALID_KEY);

        ArgumentCaptor<DeleteObjectRequest> captor =
                ArgumentCaptor.forClass(DeleteObjectRequest.class);

        verify(s3Client).deleteObject(captor.capture());

        assertEquals(BUCKET, captor.getValue().bucket());
        assertEquals(VALID_KEY, captor.getValue().key());
    }

    @Test
    void deletePropagatesS3Failure() {
        doThrow(new IllegalStateException("Delete unavailable"))
                .when(s3Client)
                .deleteObject(any(DeleteObjectRequest.class));

        assertThrows(
                IllegalStateException.class,
                () -> storage.delete(VALID_KEY)
        );
    }

    // Storage details

    @Test
    void returnsStorageProvider() {
        assertEquals("S3_COMPATIBLE", storage.getStorageProvider());
    }

    @Test
    void returnsConfiguredBucket() {
        assertEquals(BUCKET, storage.getBucket());
    }

    // Test fixtures

    private VehicleDocumentFileValidator.ValidatedDocumentFile
            validDocumentFile() {

        byte[] bytes = "vehicle-document".getBytes();

        return new VehicleDocumentFileValidator.ValidatedDocumentFile(
                bytes,
                "application/pdf",
                "pdf",
                bytes.length,
                "registration.pdf",
                "test-sha256"
        );
    }

    private ResponseInputStream<GetObjectResponse> responseStream(
            byte[] content) {

        return new ResponseInputStream<>(
                GetObjectResponse.builder().build(),
                AbortableInputStream.create(
                        new ByteArrayInputStream(content)
                )
        );
    }
}
