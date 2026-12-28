package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class PrivateDocumentStorageServiceTest {

    @TempDir
    Path tempDir;

    private PrivateDocumentStorageService storageService;

    @BeforeEach
    void setUp() {
        storageService = new PrivateDocumentStorageService(
                tempDir.resolve("documents").toString()
        );
    }

    private byte[] pdfContent() {
        return "%PDF-1.7\nYellaRide test document".getBytes();
    }

    private byte[] jpegContent() {
        return new byte[] {
                (byte) 0xFF, (byte) 0xD8, (byte) 0xFF,
                (byte) 0xE0, 0x00, 0x10, 0x4A, 0x46,
                0x54, 0x45
        };
    }

    private byte[] pngContent() {
        return new byte[] {
                (byte) 0x89, 0x50, 0x4E, 0x47,
                0x0D, 0x0A, 0x1A, 0x0A,
                0x01, 0x02
        };
    }

    @Test
    void shouldStoreAndReadPdfDocument() {
        byte[] content = pdfContent();

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "licence.pdf",
                "application/pdf",
                content
        );

        PrivateDocumentStorageService.StoredDocument stored =
                storageService.store(file);

        assertTrue(stored.storageKey().endsWith(".pdf"));
        assertEquals("application/pdf", stored.contentType());
        assertEquals("licence.pdf", stored.originalFileName());
        assertArrayEquals(content, storageService.read(stored.storageKey()));
    }

    @Test
    void shouldStoreJpegDocument() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "photo.jpg",
                "image/jpeg",
                jpegContent()
        );

        PrivateDocumentStorageService.StoredDocument stored =
                storageService.store(file);

        assertTrue(stored.storageKey().endsWith(".jpg"));
        assertEquals("image/jpeg", stored.contentType());
        assertArrayEquals(
                jpegContent(),
                storageService.read(stored.storageKey())
        );
    }

    @Test
    void shouldStorePngDocument() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "photo.png",
                "image/png",
                pngContent()
        );

        PrivateDocumentStorageService.StoredDocument stored =
                storageService.store(file);

        assertTrue(stored.storageKey().endsWith(".png"));
        assertEquals("image/png", stored.contentType());
        assertArrayEquals(
                pngContent(),
                storageService.read(stored.storageKey())
        );
    }

    @Test
    void shouldRejectNullFile() {
        assertStoreStatus(
                HttpStatus.BAD_REQUEST,
                () -> storageService.store(null)
        );
    }

    @Test
    void shouldRejectEmptyFile() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "empty.pdf",
                "application/pdf",
                new byte[0]
        );

        assertStoreStatus(
                HttpStatus.BAD_REQUEST,
                () -> storageService.store(file)
        );
    }

    @Test
    void shouldRejectUnsupportedFileSignature() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "fake.pdf",
                "application/pdf",
                "This is not a real PDF".getBytes()
        );

        assertStoreStatus(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                () -> storageService.store(file)
        );

        Path directory = tempDir.resolve("documents");

        try (Stream<Path> files = Files.list(directory)) {
            assertEquals(
                    0,
                    files.count(),
                    "Temporary file should be cleaned after invalid upload"
            );
        } catch (IOException exception) {
            fail("Unable to inspect storage directory", exception);
        }
    }

    @Test
    void shouldRejectFileLargerThan10MB() {
        byte[] oversizedContent = new byte[10 * 1024 * 1024 + 1];

        byte[] header = pdfContent();
        System.arraycopy(header, 0, oversizedContent, 0, header.length);

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "oversized.pdf",
                "application/pdf",
                oversizedContent
        );

        assertStoreStatus(
                HttpStatus.PAYLOAD_TOO_LARGE,
                () -> storageService.store(file)
        );
    }

    @Test
    void shouldSanitizeOriginalFileName() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "../../private/licence.pdf",
                "application/pdf",
                pdfContent()
        );

        PrivateDocumentStorageService.StoredDocument stored =
                storageService.store(file);

        assertEquals("licence.pdf", stored.originalFileName());
    }

    @Test
    void shouldUseDefaultNameWhenOriginalFileNameIsMissing() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                null,
                "application/pdf",
                pdfContent()
        );

        PrivateDocumentStorageService.StoredDocument stored =
                storageService.store(file);

        assertEquals("driver-document", stored.originalFileName());
    }

    @Test
    void shouldDeleteStoredDocument() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "licence.pdf",
                "application/pdf",
                pdfContent()
        );

        PrivateDocumentStorageService.StoredDocument stored =
                storageService.store(file);

        storageService.delete(stored.storageKey());

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.read(stored.storageKey())
        );
    }

    @Test
    void shouldIgnoreNullOrBlankDeleteKey() {
        assertDoesNotThrow(() -> storageService.delete(null));
        assertDoesNotThrow(() -> storageService.delete(" "));
    }

    @Test
    void shouldRejectInvalidStorageKeys() {
        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.read("../outside.pdf")
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.read("invalid-key.pdf")
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.delete("../../outside.pdf")
        );
    }

    @Test
    void shouldRejectReadingSymbolicLink() throws IOException {
        Path directory = tempDir.resolve("documents");
        Files.createDirectories(directory);

        Path externalFile = tempDir.resolve("external.pdf");
        Files.write(externalFile, pdfContent());

        String storageKey = UUID.randomUUID() + ".pdf";

        Path symbolicLink = directory.resolve(storageKey);

        Files.createSymbolicLink(symbolicLink, externalFile);

        assertThrows(
                IllegalArgumentException.class,
                () -> storageService.read(storageKey)
        );
    }

    @Test
    void shouldRejectSymbolicLinkStorageDirectory() throws IOException {
        Path actualDirectory = tempDir.resolve("actual-documents");
        Files.createDirectories(actualDirectory);

        Path symbolicDirectory = tempDir.resolve("linked-documents");

        Files.createSymbolicLink(symbolicDirectory, actualDirectory);

        PrivateDocumentStorageService linkedStorage =
                new PrivateDocumentStorageService(
                        symbolicDirectory.toString()
                );

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "licence.pdf",
                "application/pdf",
                pdfContent()
        );

        assertThrows(
                IllegalStateException.class,
                () -> linkedStorage.store(file)
        );
    }
    private void assertStoreStatus(
            HttpStatus expectedStatus,
            org.junit.jupiter.api.function.Executable action) {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                action
        );

        assertEquals(expectedStatus, exception.getStatusCode());
    }

}
