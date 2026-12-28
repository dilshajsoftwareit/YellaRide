package com.mobility.driverservice.controller;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverSelfieResponse;
import com.mobility.driverservice.service.DriverSelfieService;
import com.mobility.driverservice.service.DriverSelfieService.SelfieFile;

@ExtendWith(MockitoExtension.class)
class DriverSelfieControllerTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Mock
    private DriverSelfieService selfieService;

    private DriverSelfieController controller;

    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverSelfieController(selfieService);

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(USER_ID.toString())
                .build();
    }

    @Test
    void uploadsSelfieUsingAuthenticatedJwtIdentity() {
        MockMultipartFile file = new MockMultipartFile(
                "selfie",
                "selfie.jpg",
                MediaType.IMAGE_JPEG_VALUE,
                new byte[]{1, 2, 3});

        DriverSelfieResponse expected = new DriverSelfieResponse(
                "/api/v1/driver/selfie",
                OffsetDateTime.now());

        when(selfieService.uploadSelfie(USER_ID, file))
                .thenReturn(expected);

        ResponseEntity<DriverSelfieResponse> response =
                controller.uploadSelfie(jwt, file);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertSame(expected, response.getBody());
        verify(selfieService).uploadSelfie(USER_ID, file);
    }

    @Test
    void retrievesJpegWithNoStoreAndNosniffHeaders() {
        byte[] bytes = new byte[]{1, 2, 3, 4};

        when(selfieService.getSelfieFile(USER_ID))
                .thenReturn(new SelfieFile(bytes, MediaType.IMAGE_JPEG_VALUE));

        ResponseEntity<byte[]> response = controller.getSelfie(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(MediaType.IMAGE_JPEG, response.getHeaders().getContentType());
        assertArrayEquals(bytes, response.getBody());
        assertEquals("nosniff",
                response.getHeaders().getFirst("X-Content-Type-Options"));
        assertTrue(response.getHeaders().getCacheControl().contains("no-store"));

        verify(selfieService).getSelfieFile(USER_ID);
    }

    @Test
    void retrievesPngWithCorrectContentType() {
        byte[] bytes = new byte[]{10, 20, 30};

        when(selfieService.getSelfieFile(USER_ID))
                .thenReturn(new SelfieFile(bytes, MediaType.IMAGE_PNG_VALUE));

        ResponseEntity<byte[]> response = controller.getSelfie(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(MediaType.IMAGE_PNG, response.getHeaders().getContentType());
        assertArrayEquals(bytes, response.getBody());
        assertEquals("nosniff",
                response.getHeaders().getFirst("X-Content-Type-Options"));
        assertTrue(response.getHeaders().getCacheControl().contains("no-store"));
    }

    @Test
    void rejectsUnsupportedStoredContentType() {
        when(selfieService.getSelfieFile(USER_ID))
                .thenReturn(new SelfieFile(
                        new byte[]{1, 2, 3},
                        MediaType.APPLICATION_PDF_VALUE));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.getSelfie(jwt));

        assertEquals(
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                exception.getStatusCode());
    }
}
