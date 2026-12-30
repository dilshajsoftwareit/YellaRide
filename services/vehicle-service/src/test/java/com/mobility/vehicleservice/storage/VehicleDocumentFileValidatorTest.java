package com.mobility.vehicleservice.storage;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import com.mobility.vehicleservice.config.VehicleDocumentStorageProperties;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator.ValidatedDocumentFile;

class VehicleDocumentFileValidatorTest {

    private VehicleDocumentFileValidator validator;
    private VehicleDocumentStorageProperties properties;

    @BeforeEach
    void setUp() {
        properties = new VehicleDocumentStorageProperties();
        properties.setMaxFileSizeBytes(10 * 1024 * 1024);
        validator = new VehicleDocumentFileValidator(properties);
    }

    @Test
    void shouldAcceptValidPdf() {
        byte[] content = "%PDF-1.7 test PDF".getBytes(StandardCharsets.US_ASCII);

        ValidatedDocumentFile result = validator.validate(
                file("document.pdf", "application/pdf", content));

        assertEquals("application/pdf", result.contentType());
        assertEquals("pdf", result.extension());
        assertArrayEquals(content, result.bytes());
        assertEquals(content.length, result.sizeBytes());
    }

    @Test
    void shouldAcceptValidJpeg() {
        byte[] content = {
                (byte) 0xFF, (byte) 0xD8, (byte) 0xFF,
                0x01, 0x02, 0x03
        };

        ValidatedDocumentFile result = validator.validate(
                file("photo.jpg", "image/jpeg", content));

        assertEquals("image/jpeg", result.contentType());
        assertEquals("jpg", result.extension());
        assertArrayEquals(content, result.bytes());
    }

    @Test
    void shouldAcceptValidPng() {
        byte[] content = {
                (byte) 0x89, 0x50, 0x4E, 0x47,
                0x0D, 0x0A, 0x1A, 0x0A,
                0x01, 0x02
        };

        ValidatedDocumentFile result = validator.validate(
                file("photo.png", "image/png", content));

        assertEquals("image/png", result.contentType());
        assertEquals("png", result.extension());
        assertArrayEquals(content, result.bytes());
    }

    @Test
    void shouldRejectUnsupportedFileContent() {
        byte[] content = "This is not a document".getBytes(StandardCharsets.UTF_8);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(
                        file("document.txt", "text/plain", content)));
    }

    @Test
    void shouldRejectEmptyFile() {
        MockMultipartFile emptyFile = file(
                "empty.pdf",
                "application/pdf",
                new byte[0]);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(emptyFile));
    }

    @Test
    void shouldRejectFileLargerThanConfiguredLimit() {
        properties.setMaxFileSizeBytes(10);

        byte[] content = "%PDF-123456789".getBytes(StandardCharsets.US_ASCII);

        assertThrows(
                IllegalArgumentException.class,
                () -> validator.validate(
                        file("large.pdf", "application/pdf", content)));
    }

    @Test
    void shouldCalculateCorrectSha256Checksum() throws Exception {
        byte[] content = "%PDF-1.7 checksum test".getBytes(StandardCharsets.US_ASCII);

        ValidatedDocumentFile result = validator.validate(
                file("document.pdf", "application/pdf", content));

        String expectedChecksum = HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(content));

        assertEquals(expectedChecksum, result.checksumSha256());
        assertEquals(64, result.checksumSha256().length());
    }

    @Test
    void shouldSanitizeWindowsAndUnixPathFromOriginalFilename() {
        byte[] content = "%PDF-1.7 filename test".getBytes(StandardCharsets.US_ASCII);

        ValidatedDocumentFile result = validator.validate(
                file("../../private\\identity\\aadhaar.pdf",
                        "application/pdf",
                        content));

        assertEquals("aadhaar.pdf", result.originalFileName());
        assertTrue(!result.originalFileName().contains("/"));
        assertTrue(!result.originalFileName().contains("\\"));
    }

    @Test
    void shouldUseDefaultFilenameWhenOriginalFilenameIsMissing() {
        byte[] content = "%PDF-1.7 filename test".getBytes(StandardCharsets.US_ASCII);

        ValidatedDocumentFile result = validator.validate(
                file(null, "application/pdf", content));

        assertEquals("document.pdf", result.originalFileName());
    }

    private MockMultipartFile file(
            String filename,
            String contentType,
            byte[] content) {

        return new MockMultipartFile(
                "file",
                filename,
                contentType,
                content);
    }
}
