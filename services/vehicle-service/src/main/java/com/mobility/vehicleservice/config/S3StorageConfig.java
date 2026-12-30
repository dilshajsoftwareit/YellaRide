package com.mobility.vehicleservice.config;

import java.net.URI;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.client.config.ClientOverrideConfiguration;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

@Configuration
public class S3StorageConfig {

    @Bean(destroyMethod = "close")
    public S3Client vehicleDocumentS3Client(
            VehicleDocumentStorageProperties properties) {

        validate(properties);

        AwsCredentialsProvider credentialsProvider =
                createCredentialsProvider(properties);

        var builder = S3Client.builder()
                .region(Region.of(properties.getRegion()))
                .credentialsProvider(credentialsProvider)
                .serviceConfiguration(createS3Configuration(properties))
                .overrideConfiguration(
                        ClientOverrideConfiguration.builder().build());

        if (StringUtils.hasText(properties.getEndpoint())) {
            builder.endpointOverride(
                    URI.create(properties.getEndpoint()));
        }

        return builder.build();
    }

    @Bean(destroyMethod = "close")
    public S3Presigner vehicleDocumentS3Presigner(
            VehicleDocumentStorageProperties properties) {

        validate(properties);

        var builder = S3Presigner.builder()
                .region(Region.of(properties.getRegion()))
                .credentialsProvider(
                        createCredentialsProvider(properties))
                .serviceConfiguration(
                        createS3Configuration(properties));

        if (StringUtils.hasText(properties.getEndpoint())) {
            builder.endpointOverride(
                    URI.create(properties.getEndpoint()));
        }

        return builder.build();
    }

    private AwsCredentialsProvider createCredentialsProvider(
            VehicleDocumentStorageProperties properties) {

        if (StringUtils.hasText(properties.getAccessKey())
                && StringUtils.hasText(properties.getSecretKey())) {
            return StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(
                            properties.getAccessKey(),
                            properties.getSecretKey()));
        }

        return DefaultCredentialsProvider.create();
    }

    private S3Configuration createS3Configuration(
            VehicleDocumentStorageProperties properties) {

        return S3Configuration.builder()
                .pathStyleAccessEnabled(
                        properties.isPathStyleAccess())
                .build();
    }

    private void validate(
            VehicleDocumentStorageProperties properties) {

        if (!StringUtils.hasText(properties.getBucket())) {
            throw new IllegalStateException(
                    "Vehicle document storage bucket must be configured.");
        }

        if (!StringUtils.hasText(properties.getRegion())) {
            throw new IllegalStateException(
                    "Vehicle document storage region must be configured.");
        }

        boolean accessKeyPresent =
                StringUtils.hasText(properties.getAccessKey());
        boolean secretKeyPresent =
                StringUtils.hasText(properties.getSecretKey());

        if (accessKeyPresent != secretKeyPresent) {
            throw new IllegalStateException(
                    "Configure both S3 access key and secret key, or neither.");
        }

        if (properties.getMaxFileSizeBytes() <= 0) {
            throw new IllegalStateException(
                    "Maximum document file size must be positive.");
        }
    }
}
