package com.mobility.vehicleservice.storage;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.mobility.vehicleservice.config.VehicleDocumentStorageProperties;

import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

@Service
public class S3VehicleDocumentStorageService {

    private static final String STORAGE_PROVIDER = "S3_COMPATIBLE";
    private static final String OBJECT_PREFIX = "vehicle-documents/";
    private static final Duration UPLOAD_URL_TTL = Duration.ofMinutes(10);

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final VehicleDocumentStorageProperties properties;

    @Autowired
    public S3VehicleDocumentStorageService(
            S3Client s3Client,
            S3Presigner s3Presigner,
            VehicleDocumentStorageProperties properties) {
        this.s3Client = s3Client;
        this.s3Presigner = s3Presigner;
        this.properties = properties;
    }

    /**
     * Compatibility constructor for existing unit tests that only exercise
     * direct S3 operations. Presigned uploads require the configured presigner.
     */
    public S3VehicleDocumentStorageService(
            S3Client s3Client,
            VehicleDocumentStorageProperties properties) {
        this.s3Client = s3Client;
        this.s3Presigner = null;
        this.properties = properties;
    }

    public PresignedUploadTarget createPresignedUpload(
            UUID vehicleId,
            String contentType,
            long expectedFileSizeBytes,
            String extension) {

        if (vehicleId == null) {
            throw new IllegalArgumentException("Vehicle ID is required.");
        }
        if (!StringUtils.hasText(contentType)) {
            throw new IllegalArgumentException("Content type is required.");
        }
        if (expectedFileSizeBytes <= 0
                || expectedFileSizeBytes > properties.getMaxFileSizeBytes()) {
            throw new IllegalArgumentException("Uploaded document size is invalid.");
        }
        if (!StringUtils.hasText(extension)
                || !extension.matches("[a-zA-Z0-9]{2,5}")) {
            throw new IllegalArgumentException("File extension is invalid.");
        }
        if (s3Presigner == null) {
            throw new IllegalStateException(
                    "S3 presigner is not configured for upload sessions.");
        }

        String objectKey = OBJECT_PREFIX + vehicleId + "/"
                + UUID.randomUUID() + "." + extension.toLowerCase();

        PutObjectRequest putRequest = PutObjectRequest.builder()
                .bucket(properties.getBucket())
                .key(objectKey)
                .contentType(contentType)
                .contentLength(expectedFileSizeBytes)
                .build();

        var presignedRequest = s3Presigner.presignPutObject(
                PutObjectPresignRequest.builder()
                        .signatureDuration(UPLOAD_URL_TTL)
                        .putObjectRequest(putRequest)
                        .build());

        return new PresignedUploadTarget(
                STORAGE_PROVIDER,
                properties.getBucket(),
                objectKey,
                presignedRequest.url().toString(),
                contentType,
                expectedFileSizeBytes,
                UPLOAD_URL_TTL.toSeconds());
    }

    public StoredDocumentObject upload(
            UUID vehicleId,
            VehicleDocumentFileValidator.ValidatedDocumentFile file) {

        if (vehicleId == null || file == null) {
            throw new IllegalArgumentException(
                    "Vehicle ID and validated document are required.");
        }

        String objectKey = OBJECT_PREFIX
                + vehicleId
                + "/"
                + UUID.randomUUID()
                + "."
                + file.extension();

        PutObjectRequest request = PutObjectRequest.builder()
                .bucket(properties.getBucket())
                .key(objectKey)
                .contentType(file.contentType())
                .contentLength((long) file.sizeBytes())
                .metadata(Map.of("sha256", file.checksumSha256()))
                .build();

        s3Client.putObject(request, RequestBody.fromBytes(file.bytes()));

        return new StoredDocumentObject(
                STORAGE_PROVIDER,
                properties.getBucket(),
                objectKey);
    }

    public HeadObjectResponse inspect(String objectKey) {
        validateObjectKey(objectKey);

        HeadObjectResponse response = s3Client.headObject(
                HeadObjectRequest.builder()
                        .bucket(properties.getBucket())
                        .key(objectKey)
                        .build());

        Long contentLength = response.contentLength();

        if (contentLength == null
                || contentLength <= 0
                || contentLength > properties.getMaxFileSizeBytes()) {
            throw new IllegalArgumentException(
                    "Uploaded document size is invalid.");
        }

        return response;
    }

    public byte[] downloadBytes(String objectKey) {
        validateObjectKey(objectKey);

        try (ResponseInputStream<GetObjectResponse> input =
                     s3Client.getObject(
                             GetObjectRequest.builder()
                                     .bucket(properties.getBucket())
                                     .key(objectKey)
                                     .build())) {

            byte[] content = input.readNBytes(
                    Math.toIntExact(properties.getMaxFileSizeBytes() + 1));

            if (content.length == 0
                    || content.length > properties.getMaxFileSizeBytes()) {
                throw new IllegalArgumentException(
                        "Uploaded document size is invalid.");
            }

            return content;

        } catch (IOException exception) {
            throw new IllegalStateException(
                    "Unable to read uploaded document from private storage.",
                    exception);
        }
    }

    public ResponseInputStream<GetObjectResponse> download(String objectKey) {
        validateObjectKey(objectKey);

        GetObjectRequest request = GetObjectRequest.builder()
                .bucket(properties.getBucket())
                .key(objectKey)
                .build();

        return s3Client.getObject(request);
    }

    public void delete(String objectKey) {
        validateObjectKey(objectKey);

        s3Client.deleteObject(
                DeleteObjectRequest.builder()
                        .bucket(properties.getBucket())
                        .key(objectKey)
                        .build());
    }

    public String getStorageProvider() {
        return STORAGE_PROVIDER;
    }

    public String getBucket() {
        return properties.getBucket();
    }

    private void validateObjectKey(String objectKey) {
        if (!StringUtils.hasText(objectKey)
                || !objectKey.startsWith(OBJECT_PREFIX)
                || objectKey.contains("..")
                || objectKey.startsWith("/")
                || objectKey.contains("\\")) {
            throw new IllegalArgumentException(
                    "Invalid vehicle document storage key.");
        }
    }

    public record StoredDocumentObject(
            String storageProvider,
            String bucket,
            String objectKey) {
    }

    public record PresignedUploadTarget(
            String storageProvider,
            String bucket,
            String objectKey,
            String uploadUrl,
            String contentType,
            long expectedFileSizeBytes,
            long expiresInSeconds) {
    }
}
