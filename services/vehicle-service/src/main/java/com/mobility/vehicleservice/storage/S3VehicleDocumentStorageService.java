package com.mobility.vehicleservice.storage;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import com.mobility.vehicleservice.config.VehicleDocumentStorageProperties;

import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

@Service
public class S3VehicleDocumentStorageService {

    private static final String STORAGE_PROVIDER = "S3_COMPATIBLE";
    private static final String OBJECT_PREFIX = "vehicle-documents/";

    private final S3Client s3Client;
    private final VehicleDocumentStorageProperties properties;

    public S3VehicleDocumentStorageService(
            S3Client s3Client,
            VehicleDocumentStorageProperties properties) {
        this.s3Client = s3Client;
        this.properties = properties;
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
                .metadata(Map.of(
                        "sha256", file.checksumSha256()))
                .build();

        s3Client.putObject(
                request,
                RequestBody.fromBytes(file.bytes()));

        return new StoredDocumentObject(
                STORAGE_PROVIDER,
                properties.getBucket(),
                objectKey);
    }

    public ResponseInputStream<GetObjectResponse> download(
            String objectKey) {

        validateObjectKey(objectKey);

        GetObjectRequest request = GetObjectRequest.builder()
                .bucket(properties.getBucket())
                .key(objectKey)
                .build();

        return s3Client.getObject(request);
    }

    public void delete(String objectKey) {

        validateObjectKey(objectKey);

        DeleteObjectRequest request = DeleteObjectRequest.builder()
                .bucket(properties.getBucket())
                .key(objectKey)
                .build();

        s3Client.deleteObject(request);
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
}
