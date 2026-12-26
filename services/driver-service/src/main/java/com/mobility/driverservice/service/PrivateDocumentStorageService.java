
package com.mobility.driverservice.service;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class PrivateDocumentStorageService {

    private static final long MAX_FILE_SIZE = 10L * 1024 * 1024;

    private static final int BUFFER_SIZE = 8192;

    private static final Pattern STORAGE_KEY_PATTERN =
            Pattern.compile(
                    "^[0-9a-fA-F-]{36}\\.(pdf|jpg|png)$"
            );

    private final Path storageDirectory;

    public PrivateDocumentStorageService(
            @Value("${storage.documents.directory}") String directory) {

        this.storageDirectory = Path.of(directory)
                .toAbsolutePath()
                .normalize();
    }

    /**
     * Stores a document in private storage.
     */
    public StoredDocument store(MultipartFile file) {

        validateFile(file);

        Path temporaryFile = null;

        try {
            Files.createDirectories(storageDirectory);

            if (Files.isSymbolicLink(storageDirectory)) {
                throw new IllegalStateException(
                        "Document storage directory cannot be a symbolic link."
                );
            }

            temporaryFile = Files.createTempFile(
                    storageDirectory,
                    ".document-upload-",
                    ".tmp"
            );

            String extension;
            String contentType;
            String originalFileName;

            try (InputStream inputStream = file.getInputStream()) {

                byte[] header = inputStream.readNBytes(8);

                if (isPdf(header)) {
                    extension = ".pdf";
                    contentType = "application/pdf";

                } else if (isJpeg(header)) {
                    extension = ".jpg";
                    contentType = "image/jpeg";

                } else if (isPng(header)) {
                    extension = ".png";
                    contentType = "image/png";

                } else {
                    throw new IllegalArgumentException(
                            "Only PDF, JPEG and PNG documents are supported."
                    );
                }

                long totalBytes = header.length;

                try (OutputStream outputStream = Files.newOutputStream(
                        temporaryFile,
                        StandardOpenOption.WRITE,
                        StandardOpenOption.TRUNCATE_EXISTING)) {

                    outputStream.write(header);

                    byte[] buffer = new byte[BUFFER_SIZE];

                    int bytesRead;

                    while ((bytesRead = inputStream.read(buffer)) != -1) {

                        totalBytes += bytesRead;

                        if (totalBytes > MAX_FILE_SIZE) {
                            throw new IllegalArgumentException(
                                    "Document size cannot exceed 10 MB."
                            );
                        }

                        outputStream.write(buffer, 0, bytesRead);
                    }
                }
            }

            String fileName = UUID.randomUUID() + extension;

            Path destination = resolveStoragePath(fileName);

            try {
                Files.move(
                        temporaryFile,
                        destination,
                        StandardCopyOption.ATOMIC_MOVE
                );

            } catch (AtomicMoveNotSupportedException exception) {

                Files.move(
                        temporaryFile,
                        destination
                );
            }

            temporaryFile = null;

            originalFileName = sanitizeOriginalFileName(
                    file.getOriginalFilename()
            );

            return new StoredDocument(
                    fileName,
                    contentType,
                    originalFileName
            );

        } catch (IOException exception) {

            throw new IllegalStateException(
                    "Unable to store driver document.",
                    exception
            );

        } finally {

            if (temporaryFile != null) {
                try {
                    Files.deleteIfExists(temporaryFile);
                } catch (IOException ignored) {
                    // Temporary-file cleanup must not hide the original error.
                }
            }
        }
    }

    /**
     * Reads a document from private storage.
     */
    public byte[] read(String storageKey) {

        Path file = resolveStoragePath(storageKey);

        try {

            if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) {
                throw new IllegalArgumentException(
                        "Document file does not exist."
                );
            }

            long size = Files.size(file);

            if (size <= 0 || size > MAX_FILE_SIZE) {
                throw new IllegalStateException(
                        "Stored document has an invalid file size."
                );
            }

            return Files.readAllBytes(file);

        } catch (IOException exception) {

            throw new IllegalStateException(
                    "Unable to read driver document.",
                    exception
            );
        }
    }

    /**
     * Deletes a document from private storage.
     */
    public void delete(String storageKey) {

        if (storageKey == null || storageKey.isBlank()) {
            return;
        }

        Path file = resolveStoragePath(storageKey);

        try {
            Files.deleteIfExists(file);

        } catch (IOException exception) {

            throw new IllegalStateException(
                    "Unable to delete driver document.",
                    exception
            );
        }
    }

    /**
     * Resolves only UUID-based document storage keys.
     */
    private Path resolveStoragePath(String storageKey) {

        if (storageKey == null
                || !STORAGE_KEY_PATTERN.matcher(storageKey).matches()) {

            throw new IllegalArgumentException(
                    "Invalid document storage key."
            );
        }

        Path file = storageDirectory.resolve(storageKey)
                .normalize();

        if (!file.startsWith(storageDirectory)
                || !storageDirectory.equals(file.getParent())) {

            throw new IllegalArgumentException(
                    "Invalid document storage path."
            );
        }

        return file;
    }

    private void validateFile(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException(
                    "Document file is required."
            );
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException(
                    "Document size cannot exceed 10 MB."
            );
        }
    }

    /**
     * Removes directory components and control characters
     * from the original filename.
     */
    private String sanitizeOriginalFileName(String originalFileName) {

        if (originalFileName == null || originalFileName.isBlank()) {
            return "driver-document";
        }

        String sanitized = originalFileName
                .replace('\\', '/');

        int lastSeparator = sanitized.lastIndexOf('/');

        if (lastSeparator >= 0) {
            sanitized = sanitized.substring(lastSeparator + 1);
        }

        sanitized = sanitized
                .replaceAll("[\\p{Cntrl}]", "")
                .trim();

        if (sanitized.isBlank()) {
            return "driver-document";
        }

        if (sanitized.length() > 255) {
            sanitized = sanitized.substring(0, 255);
        }

        return sanitized;
    }

    private boolean isPdf(byte[] header) {

        return header.length >= 5
                && header[0] == '%'
                && header[1] == 'P'
                && header[2] == 'D'
                && header[3] == 'F'
                && header[4] == '-';
    }

    private boolean isJpeg(byte[] header) {

        return header.length >= 3
                && (header[0] & 0xFF) == 0xFF
                && (header[1] & 0xFF) == 0xD8
                && (header[2] & 0xFF) == 0xFF;
    }

    private boolean isPng(byte[] header) {

        return header.length >= 8
                && (header[0] & 0xFF) == 0x89
                && header[1] == 'P'
                && header[2] == 'N'
                && header[3] == 'G'
                && (header[4] & 0xFF) == 0x0D
                && (header[5] & 0xFF) == 0x0A
                && (header[6] & 0xFF) == 0x1A
                && (header[7] & 0xFF) == 0x0A;
    }

    public record StoredDocument(
            String storageKey,
            String contentType,
            String originalFileName) {
    }
}
