package com.mobility.vehicleservice.storage;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import com.mobility.vehicleservice.config.VehicleDocumentStorageProperties;

@Component
public class VehicleDocumentFileValidator {

    private final VehicleDocumentStorageProperties properties;

    public VehicleDocumentFileValidator(
            VehicleDocumentStorageProperties properties) {
        this.properties = properties;
    }

    public ValidatedDocumentFile validate(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "A document file is required.");
        }

        long size = file.getSize();

        if (size <= 0 || size > properties.getMaxFileSizeBytes()) {
            throw new IllegalArgumentException(
                    "Document file must be between 1 byte and "
                            + properties.getMaxFileSizeBytes()
                            + " bytes.");
        }

        final byte[] bytes;

        try {
            bytes = file.getBytes();
        } catch (IOException exception) {
            throw new UncheckedIOException(
                    "Unable to read the uploaded document.",
                    exception);
        }

        return validate(
                bytes,
                file.getOriginalFilename());
    }

    /**
     * Validates bytes downloaded from private object storage.
     * Never trusts the content type supplied by the mobile client.
     */
    public ValidatedDocumentFile validate(
            byte[] bytes,
            String originalFileName) {

        if (bytes == null || bytes.length == 0
                || bytes.length > properties.getMaxFileSizeBytes()) {
            throw new IllegalArgumentException(
                    "Document file size is invalid.");
        }

        DetectedFileType detectedType = detectFileType(bytes);

        String checksum = calculateSha256(bytes);

        String sanitizedFileName = sanitizeFileName(
                originalFileName,
                detectedType.extension());

        return new ValidatedDocumentFile(
                bytes,
                detectedType.contentType(),
                detectedType.extension(),
                bytes.length,
                sanitizedFileName,
                checksum);
    }

    private DetectedFileType detectFileType(byte[] bytes) {

        // PDF: %PDF-
        if (startsWith(bytes, new byte[] {
                0x25, 0x50, 0x44, 0x46, 0x2D
        })) {
            return new DetectedFileType(
                    "application/pdf", "pdf");
        }

        // JPEG: FF D8 FF
        if (startsWith(bytes, new byte[] {
                (byte) 0xFF, (byte) 0xD8, (byte) 0xFF
        })) {
            return new DetectedFileType(
                    "image/jpeg", "jpg");
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (startsWith(bytes, new byte[] {
                (byte) 0x89, 0x50, 0x4E, 0x47,
                0x0D, 0x0A, 0x1A, 0x0A
        })) {
            return new DetectedFileType(
                    "image/png", "png");
        }

        throw new IllegalArgumentException(
                "Unsupported document format. Upload a valid PDF, JPEG or PNG file.");
    }

    private boolean startsWith(byte[] content, byte[] signature) {

        if (content.length < signature.length) {
            return false;
        }

        for (int index = 0; index < signature.length; index++) {
            if (content[index] != signature[index]) {
                return false;
            }
        }

        return true;
    }

    private String calculateSha256(byte[] bytes) {

        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(bytes));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "SHA-256 is not available.", exception);
        }
    }

    private String sanitizeFileName(
            String originalFileName,
            String extension) {

        String fileName = StringUtils.hasText(originalFileName)
                ? originalFileName.trim()
                : "document." + extension;

        int separator = Math.max(
                fileName.lastIndexOf('/'),
                fileName.lastIndexOf('\\'));

        if (separator >= 0) {
            fileName = fileName.substring(separator + 1);
        }

        fileName = fileName.replaceAll(
                "[\\p{Cntrl}/\\\\]", "_").trim();

        if (!StringUtils.hasText(fileName)) {
            fileName = "document." + extension;
        }

        if (fileName.length() > 255) {
            fileName = fileName.substring(
                    fileName.length() - 255);
        }

        return fileName;
    }

    private record DetectedFileType(
            String contentType,
            String extension) {
    }

    public record ValidatedDocumentFile(
            byte[] bytes,
            String contentType,
            String extension,
            long sizeBytes,
            String originalFileName,
            String checksumSha256) {
    }
}
