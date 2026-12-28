package com.mobility.driverservice.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverDocumentRequest;
import com.mobility.driverservice.dto.DriverDocumentResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.mapper.DriverDocumentMapper;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.service.DriverDocumentService;
import com.mobility.driverservice.service.DriverDocumentService.DocumentFile;

@ExtendWith(MockitoExtension.class)
class DriverDocumentControllerTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID DRIVER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Mock
    private DriverDocumentService documentService;

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverDocumentMapper documentMapper;

    private DriverDocumentController controller;
    private Driver driver;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverDocumentController(
                documentService,
                driverRepository,
                documentMapper
        );

        driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setUserId(USER_ID);

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(USER_ID.toString())
                .build();
    }

    @Test
    void shouldUploadDocumentAndReturnCreatedResponse() {
        DriverDocumentRequest request = new DriverDocumentRequest();
        DriverDocument saved = new DriverDocument();
        DriverDocumentResponse expected = new DriverDocumentResponse();

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.uploadDocument(DRIVER_ID, request))
                .thenReturn(saved);
        when(documentMapper.toResponse(saved))
                .thenReturn(expected);

        ResponseEntity<DriverDocumentResponse> response =
                controller.uploadDocument(jwt, request);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertSame(expected, response.getBody());

        verify(documentService).uploadDocument(DRIVER_ID, request);
        verify(documentMapper).toResponse(saved);
    }

    @Test
    void shouldRetrieveAllDocumentsForAuthenticatedDriver() {
        DriverDocument first = new DriverDocument();
        DriverDocument second = new DriverDocument();

        DriverDocumentResponse firstResponse =
                new DriverDocumentResponse();
        DriverDocumentResponse secondResponse =
                new DriverDocumentResponse();

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocuments(DRIVER_ID))
                .thenReturn(List.of(first, second));
        when(documentMapper.toResponse(first)).thenReturn(firstResponse);
        when(documentMapper.toResponse(second)).thenReturn(secondResponse);

        ResponseEntity<List<DriverDocumentResponse>> response =
                controller.getDocuments(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(2, response.getBody().size());
        assertSame(firstResponse, response.getBody().get(0));
        assertSame(secondResponse, response.getBody().get(1));

        verify(documentService).getDocuments(DRIVER_ID);
        verify(documentMapper).toResponse(first);
        verify(documentMapper).toResponse(second);
    }

    @Test
    void shouldReturnEmptyListWhenDriverHasNoDocuments() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocuments(DRIVER_ID))
                .thenReturn(List.of());

        ResponseEntity<List<DriverDocumentResponse>> response =
                controller.getDocuments(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().isEmpty());

        verifyNoInteractions(documentMapper);
    }

    @Test
    void shouldRetrieveDocumentMetadata() {
        DriverDocument document = new DriverDocument();
        DriverDocumentResponse expected = new DriverDocumentResponse();

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocument(
                DRIVER_ID,
                DriverDocumentType.LICENCE
        )).thenReturn(document);
        when(documentMapper.toResponse(document)).thenReturn(expected);

        ResponseEntity<DriverDocumentResponse> response =
                controller.getDocument(jwt, "licence");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());

        verify(documentService).getDocument(
                DRIVER_ID,
                DriverDocumentType.LICENCE
        );
    }

    @Test
    void shouldRejectInvalidDocumentType() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getDocument(jwt, "invalid-type")
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(documentService, documentMapper);
    }

    @Test
    void shouldRejectWhenDriverProfileDoesNotExist() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getDocuments(jwt)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verifyNoInteractions(documentService, documentMapper);
    }

    @Test
    void shouldRejectNullJwt() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getDocuments(null)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(
                driverRepository,
                documentService,
                documentMapper
        );
    }

    @Test
    void shouldRejectInvalidJwtSubject() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject("invalid-user-id")
                .build();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getDocuments(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(
                driverRepository,
                documentService,
                documentMapper
        );
    }

    @Test
    void shouldReturnPdfFileWithSecureHeaders() {
        byte[] content = new byte[]{1, 2, 3, 4};

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocumentFile(
                DRIVER_ID,
                DriverDocumentType.RC
        )).thenReturn(new DocumentFile(
                content,
                MediaType.APPLICATION_PDF_VALUE,
                "vehicle-rc.pdf"
        ));

        ResponseEntity<byte[]> response =
                controller.getDocumentFile(jwt, "rc");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(MediaType.APPLICATION_PDF,
                response.getHeaders().getContentType());
        assertArrayEquals(content, response.getBody());
        assertEquals("nosniff",
                response.getHeaders().getFirst("X-Content-Type-Options"));
        assertTrue(response.getHeaders().getCacheControl().contains("no-store"));
        assertTrue(response.getHeaders()
                .getContentDisposition().isInline());
        assertEquals("vehicle-rc.pdf",
                response.getHeaders().getContentDisposition().getFilename());
    }

    @Test
    void shouldReturnJpegFile() {
        byte[] content = new byte[]{5, 6, 7};

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocumentFile(
                DRIVER_ID,
                DriverDocumentType.AADHAAR
        )).thenReturn(new DocumentFile(
                content,
                MediaType.IMAGE_JPEG_VALUE,
                "aadhaar.jpg"
        ));

        ResponseEntity<byte[]> response =
                controller.getDocumentFile(jwt, "aadhaar");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(MediaType.IMAGE_JPEG,
                response.getHeaders().getContentType());
        assertArrayEquals(content, response.getBody());
    }

    @Test
    void shouldReturnPngFile() {
        byte[] content = new byte[]{8, 9, 10};

        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocumentFile(
                DRIVER_ID,
                DriverDocumentType.PAN
        )).thenReturn(new DocumentFile(
                content,
                MediaType.IMAGE_PNG_VALUE,
                "pan.png"
        ));

        ResponseEntity<byte[]> response =
                controller.getDocumentFile(jwt, "pan");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(MediaType.IMAGE_PNG,
                response.getHeaders().getContentType());
        assertArrayEquals(content, response.getBody());
    }

    @Test
    void shouldUseDefaultFilenameWhenStoredFilenameIsNull() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocumentFile(
                DRIVER_ID,
                DriverDocumentType.RC
        )).thenReturn(new DocumentFile(
                new byte[]{1},
                MediaType.APPLICATION_PDF_VALUE,
                null
        ));

        ResponseEntity<byte[]> response =
                controller.getDocumentFile(jwt, "rc");

        assertEquals("driver-document",
                response.getHeaders().getContentDisposition().getFilename());
    }

    @Test
    void shouldRejectUnsupportedStoredContentType() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocumentFile(
                DRIVER_ID,
                DriverDocumentType.RC
        )).thenReturn(new DocumentFile(
                new byte[]{1},
                "application/octet-stream",
                "document.bin"
        ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getDocumentFile(jwt, "rc")
        );

        assertEquals(
                HttpStatus.INTERNAL_SERVER_ERROR,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectMalformedStoredContentType() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));
        when(documentService.getDocumentFile(
                DRIVER_ID,
                DriverDocumentType.RC
        )).thenReturn(new DocumentFile(
                new byte[]{1},
                "not a valid media type",
                "document.bin"
        ));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getDocumentFile(jwt, "rc")
        );

        assertEquals(
                HttpStatus.INTERNAL_SERVER_ERROR,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectInvalidDocumentTypeWhenRetrievingFile() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getDocumentFile(jwt, "unknown")
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(documentService);
    }
}
