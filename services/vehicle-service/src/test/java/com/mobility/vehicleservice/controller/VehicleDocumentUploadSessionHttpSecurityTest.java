package com.mobility.vehicleservice.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.vehicleservice.config.SecurityConfig;
import com.mobility.vehicleservice.service.VehicleDocumentUploadSessionService;
import com.mobility.vehicleservice.service.VehicleDocumentUploadSessionService.UploadSessionCreatedResponse;

@WebMvcTest(VehicleDocumentUploadSessionController.class)
@Import(SecurityConfig.class)
@ActiveProfiles("prod")
@TestPropertySource(properties = {
        "spring.security.oauth2.resourceserver.jwt.jwk-set-uri=http://localhost:9999/test-jwks"
})
class VehicleDocumentUploadSessionHttpSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private VehicleDocumentUploadSessionService uploadSessionService;

    @MockBean
    private JwtDecoder jwtDecoder;

    private final UUID vehicleId = UUID.randomUUID();

    private String validRequest() {
        return """
                {
                  "vehicleId": "%s",
                  "documentType": "REGISTRATION_CERTIFICATE",
                  "originalFileName": "rc.pdf",
                  "contentType": "application/pdf",
                  "expectedFileSizeBytes": 1024
                }
                """.formatted(vehicleId);
    }

    @Test
    void driverCanCreateUploadSession() throws Exception {
        when(uploadSessionService.createSession(
                any(), any(), any(), any(), any(), any(), any(), any(), any(Long.class)))
                .thenReturn(new UploadSessionCreatedResponse(
                        UUID.randomUUID(),
                        "https://example.invalid/upload",
                        "application/pdf",
                        1024L,
                        OffsetDateTime.now().plusMinutes(10),
                        600L));

        mockMvc.perform(post("/kyc/upload-sessions")
                        .with(jwt().authorities(
                                new SimpleGrantedAuthority("ROLE_DRIVER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validRequest()))
                .andExpect(status().isCreated());
    }

    @Test
    void operationsCannotCreateUploadSession() throws Exception {
        mockMvc.perform(post("/kyc/upload-sessions")
                        .with(jwt().authorities(
                                new SimpleGrantedAuthority("ROLE_OPERATIONS")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validRequest()))
                .andExpect(status().isForbidden());

        verify(uploadSessionService, never()).createSession(
                any(), any(), any(), any(), any(), any(), any(), any(), any(Long.class));
    }

    @Test
    void adminCannotCreateUploadSession() throws Exception {
        mockMvc.perform(post("/kyc/upload-sessions")
                        .with(jwt().authorities(
                                new SimpleGrantedAuthority("ROLE_ADMIN")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validRequest()))
                .andExpect(status().isForbidden());

        verify(uploadSessionService, never()).createSession(
                any(), any(), any(), any(), any(), any(), any(), any(), any(Long.class));
    }

    @Test
    void unauthenticatedUserCannotCreateUploadSession() throws Exception {
        mockMvc.perform(post("/kyc/upload-sessions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validRequest()))
                .andExpect(status().isUnauthorized());

        verify(uploadSessionService, never()).createSession(
                any(), any(), any(), any(), any(), any(), any(), any(), any(Long.class));
    }
}
