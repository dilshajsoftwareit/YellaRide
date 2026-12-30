package com.mobility.vehicleservice.controller;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.mobility.vehicleservice.config.SecurityConfig;
import com.mobility.vehicleservice.service.VehicleVerificationService;

@WebMvcTest(VehicleVerificationController.class)
@Import(SecurityConfig.class)
@ActiveProfiles("prod")
@TestPropertySource(properties = {
        "spring.security.oauth2.resourceserver.jwt.jwk-set-uri=http://localhost:9999/test-jwks"
})
class VehicleVerificationHttpSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private VehicleVerificationService verificationService;

    @MockBean
    private JwtDecoder jwtDecoder;

    private UUID documentId;

    @BeforeEach
    void setUp() {
        documentId = UUID.randomUUID();
    }

    @Test
    void operationsMustReceiveForbiddenForVerificationHistory()
            throws Exception {

        mockMvc.perform(get(
                        "/api/v1/vehicle-verifications/document/{documentId}",
                        documentId)
                .with(jwt().authorities(
                        new SimpleGrantedAuthority("ROLE_OPERATIONS"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void operationsMustReceiveForbiddenForLatestVerification()
            throws Exception {

        mockMvc.perform(get(
                        "/api/v1/vehicle-verifications/document/{documentId}/latest",
                        documentId)
                .with(jwt().authorities(
                        new SimpleGrantedAuthority("ROLE_OPERATIONS"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminMustAccessVerificationHistory() throws Exception {

        when(verificationService.getVerificationHistory(documentId))
                .thenReturn(List.of());

        mockMvc.perform(get(
                        "/api/v1/vehicle-verifications/document/{documentId}",
                        documentId)
                .with(jwt().authorities(
                        new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(status().isOk());
    }

    @Test
    void adminMustAccessLatestVerification() throws Exception {

        when(verificationService.getLatestVerification(documentId))
                .thenReturn(null);

        mockMvc.perform(get(
                        "/api/v1/vehicle-verifications/document/{documentId}/latest",
                        documentId)
                .with(jwt().authorities(
                        new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(status().isOk());
    }

    @Test
    void unauthenticatedUserMustReceiveUnauthorizedForHistory()
            throws Exception {

        mockMvc.perform(get(
                        "/api/v1/vehicle-verifications/document/{documentId}",
                        documentId))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unauthenticatedUserMustReceiveUnauthorizedForLatest()
            throws Exception {

        mockMvc.perform(get(
                        "/api/v1/vehicle-verifications/document/{documentId}/latest",
                        documentId))
                .andExpect(status().isUnauthorized());
    }
}
