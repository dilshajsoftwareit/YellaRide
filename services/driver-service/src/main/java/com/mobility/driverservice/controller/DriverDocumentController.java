
package com.mobility.driverservice.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverDocumentRequest;
import com.mobility.driverservice.dto.DriverDocumentResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.mapper.DriverDocumentMapper;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverDocumentService;
import com.mobility.driverservice.service.DriverDocumentService.DocumentFile;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/driver/documents")
public class DriverDocumentController {

    private final DriverDocumentService documentService;
    private final DriverRepository driverRepository;
    private final DriverDocumentMapper documentMapper;

    public DriverDocumentController(
            DriverDocumentService documentService,
            DriverRepository driverRepository,
            DriverDocumentMapper documentMapper) {

        this.documentService = documentService;
        this.driverRepository = driverRepository;
        this.documentMapper = documentMapper;
    }

    /**
     * Uploads or replaces a document belonging to the authenticated driver.
     */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DriverDocumentResponse> uploadDocument(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @ModelAttribute DriverDocumentRequest request) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        Driver driver = getDriver(userId);

        DriverDocument saved = documentService.uploadDocument(
                driver.getId(),
                request
        );

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentMapper.toResponse(saved));
    }

    /**
     * Retrieves all documents belonging to the authenticated driver.
     */
    @GetMapping
    public ResponseEntity<List<DriverDocumentResponse>> getDocuments(
            @AuthenticationPrincipal Jwt jwt) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        Driver driver = getDriver(userId);

        List<DriverDocumentResponse> responses =
                documentService.getDocuments(driver.getId())
                        .stream()
                        .map(documentMapper::toResponse)
                        .toList();

        return ResponseEntity.ok(responses);
    }

    /**
     * Retrieves document metadata belonging to the authenticated driver.
     */
    @GetMapping("/{type}")
    public ResponseEntity<DriverDocumentResponse> getDocument(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String type) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        Driver driver = getDriver(userId);

        DriverDocumentType documentType = parseDocumentType(type);

        DriverDocument document = documentService.getDocument(
                driver.getId(),
                documentType
        );

        return ResponseEntity.ok(documentMapper.toResponse(document));
    }

    /**
     * Retrieves the private document file belonging to the authenticated driver.
     */
    @GetMapping("/{type}/file")
    public ResponseEntity<byte[]> getDocumentFile(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String type) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        Driver driver = getDriver(userId);

        DriverDocumentType documentType = parseDocumentType(type);

        DocumentFile documentFile = documentService.getDocumentFile(
                driver.getId(),
                documentType
        );

        MediaType mediaType;

        try {
            mediaType = MediaType.parseMediaType(
                    documentFile.contentType()
            );

            if (!mediaType.equals(MediaType.APPLICATION_PDF)
                    && !mediaType.equals(MediaType.IMAGE_JPEG)
                    && !mediaType.equals(MediaType.IMAGE_PNG)) {

                throw new IllegalArgumentException(
                        "Unsupported document content type."
                );
            }

        } catch (IllegalArgumentException exception) {

            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Invalid stored document content type."
            );
        }

        HttpHeaders headers = new HttpHeaders();

        headers.setContentType(mediaType);

        headers.setContentDisposition(
                ContentDisposition.inline()
                        .filename(documentFile.originalFileName() == null
                                ? "driver-document"
                                : documentFile.originalFileName())
                        .build()
        );

        headers.setCacheControl(CacheControl.noStore());
        headers.set("X-Content-Type-Options", "nosniff");

        return new ResponseEntity<>(
                documentFile.content(),
                headers,
                HttpStatus.OK
        );
    }

    private Driver getDriver(UUID userId) {

        return driverRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."
                ));
    }

    private DriverDocumentType parseDocumentType(String type) {

        try {
            return DriverDocumentType.fromValue(type);

        } catch (IllegalArgumentException exception) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid document type."
            );
        }
    }
}
