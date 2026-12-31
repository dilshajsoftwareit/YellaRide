package com.mobility.driverservice.controller;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.driverservice.config.SecurityConfig;
import com.mobility.driverservice.enums.DriverDocumentType;
import com.mobility.driverservice.exception.GlobalExceptionHandler;
import com.mobility.driverservice.service.DriverDocumentService;
import com.mobility.driverservice.service.DriverDocumentService.DocumentFile;
import com.mobility.driverservice.service.DriverKycReviewService;
import com.mobility.driverservice.service.DriverSelfieService;
import com.mobility.driverservice.service.DriverSelfieService.SelfieFile;

@WebMvcTest(controllers = DriverKycReviewController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@TestPropertySource(properties = {
        "security.jwt.keystore-location=classpath:test-keystore.p12",
        "security.jwt.keystore-password=test-password",
        "security.jwt.key-alias=test-key",
        "security.jwt.issuer=https://yellaride.test",
        "security.jwt.audience=yellaride-test"
})
class DriverKycReviewFileControllerTest {

    private static final UUID DRIVER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final byte[] FILE_BYTES =
            "test-file-content".getBytes();

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DriverKycReviewService reviewService;

    @MockitoBean
    private DriverDocumentService documentService;

    @MockitoBean
    private DriverSelfieService selfieService;

    @MockitoBean
    private KeyStore keyStore;

    @MockitoBean
    private RSAPrivateKey jwtPrivateKey;

    @MockitoBean
    private RSAPublicKey jwtPublicKey;

    @MockitoBean
    private JwtEncoder jwtEncoder;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private org.springframework.test.web.servlet.request.RequestPostProcessor admin() {
        return user("admin").authorities(
                new SimpleGrantedAuthority("ROLE_ADMIN"));
    }

    @Test
    void adminCanDownloadPdfDocumentWithSecurityHeaders() throws Exception {
        when(documentService.getDocumentFile(
                DRIVER_ID, DriverDocumentType.LICENCE))
                .thenReturn(new DocumentFile(
                        FILE_BYTES, "application/pdf", "licence.pdf"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/documents/licence/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(content().bytes(FILE_BYTES))
                .andExpect(header().string(
                        HttpHeaders.CONTENT_DISPOSITION,
                        org.hamcrest.Matchers.containsString("inline")))
                .andExpect(header().string(
                        HttpHeaders.CONTENT_DISPOSITION,
                        org.hamcrest.Matchers.containsString("licence.pdf")))
                .andExpect(header().string(
                        HttpHeaders.CACHE_CONTROL, "no-store"))
                .andExpect(header().string(
                        "X-Content-Type-Options", "nosniff"));
    }

    @Test
    void adminCanDownloadJpegDocument() throws Exception {
        when(documentService.getDocumentFile(
                DRIVER_ID, DriverDocumentType.AADHAAR))
                .thenReturn(new DocumentFile(
                        FILE_BYTES, "image/jpeg", "aadhaar.jpg"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/documents/aadhaar/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG))
                .andExpect(content().bytes(FILE_BYTES));
    }

    @Test
    void adminCanDownloadPngDocument() throws Exception {
        when(documentService.getDocumentFile(
                DRIVER_ID, DriverDocumentType.PAN))
                .thenReturn(new DocumentFile(
                        FILE_BYTES, "image/png", "pan.png"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/documents/pan/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(content().bytes(FILE_BYTES));
    }

    @Test
    void missingDocumentFilenameUsesSafeFallback() throws Exception {
        when(documentService.getDocumentFile(
                DRIVER_ID, DriverDocumentType.RC))
                .thenReturn(new DocumentFile(
                        FILE_BYTES, "application/pdf", null));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/documents/rc/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isOk())
                .andExpect(header().string(
                        HttpHeaders.CONTENT_DISPOSITION,
                        org.hamcrest.Matchers.containsString(
                                "driver-document")));
    }

    @Test
    void invalidDocumentTypeReturnsBadRequest() throws Exception {
        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/documents/unknown/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unsupportedStoredDocumentContentTypeReturnsServerError()
            throws Exception {
        when(documentService.getDocumentFile(
                DRIVER_ID, DriverDocumentType.LICENCE))
                .thenReturn(new DocumentFile(
                        FILE_BYTES, "text/html", "unsafe.html"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/documents/licence/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void malformedStoredDocumentContentTypeReturnsServerError()
            throws Exception {
        when(documentService.getDocumentFile(
                DRIVER_ID, DriverDocumentType.LICENCE))
                .thenReturn(new DocumentFile(
                        FILE_BYTES, "not-a-media-type", "document.bin"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/documents/licence/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void adminCanDownloadJpegKycSelfieWithSecurityHeaders()
            throws Exception {
        when(selfieService.getSelfieFileByDriverId(DRIVER_ID))
                .thenReturn(new SelfieFile(FILE_BYTES, "image/jpeg"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/selfie/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_JPEG))
                .andExpect(content().bytes(FILE_BYTES))
                .andExpect(header().string(
                        HttpHeaders.CACHE_CONTROL, "no-store"))
                .andExpect(header().string(
                        "X-Content-Type-Options", "nosniff"));
    }

    @Test
    void adminCanDownloadPngKycSelfie() throws Exception {
        when(selfieService.getSelfieFileByDriverId(DRIVER_ID))
                .thenReturn(new SelfieFile(FILE_BYTES, "image/png"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/selfie/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(content().bytes(FILE_BYTES));
    }

    @Test
    void unsupportedStoredSelfieContentTypeReturnsServerError()
            throws Exception {
        when(selfieService.getSelfieFileByDriverId(DRIVER_ID))
                .thenReturn(new SelfieFile(FILE_BYTES, "image/gif"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/selfie/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void malformedStoredSelfieContentTypeReturnsServerError()
            throws Exception {
        when(selfieService.getSelfieFileByDriverId(DRIVER_ID))
                .thenReturn(new SelfieFile(
                        FILE_BYTES, "not-a-media-type"));

        mockMvc.perform(get(
                "/api/v1/driver/admin/kyc/{driverId}/selfie/file",
                DRIVER_ID).with(admin()))
                .andExpect(status().isInternalServerError());
    }
}
