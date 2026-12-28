
package com.mobility.driverservice.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.security.KeyStore;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mobility.driverservice.config.SecurityConfig;
import com.mobility.driverservice.dto.DriverKycReviewDecisionRequest;
import com.mobility.driverservice.dto.DriverKycReviewResponse;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.exception.GlobalExceptionHandler;
import com.mobility.driverservice.service.DriverKycReviewService;

@WebMvcTest(controllers = DriverKycReviewController.class)
@Import({
        SecurityConfig.class,
        GlobalExceptionHandler.class
})
@TestPropertySource(properties = {
        "security.jwt.keystore-location=classpath:test-keystore.p12",
        "security.jwt.keystore-password=test-password",
        "security.jwt.key-alias=test-key",
        "security.jwt.issuer=https://yellaride.test",
        "security.jwt.audience=yellaride-test"
})
class DriverKycReviewControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private DriverKycReviewService reviewService;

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

    private static final UUID DRIVER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID USER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    private static final UUID DOCUMENT_ID =
            UUID.fromString("33333333-3333-3333-3333-333333333333");

    private RequestPostProcessor admin() {
        return user("admin").authorities(
                new SimpleGrantedAuthority("ROLE_ADMIN"));
    }

    private DriverKycReviewResponse sampleResponse() {
        return new DriverKycReviewResponse(
                DRIVER_ID,
                USER_ID,
                "DL-TEST-123",
                DriverStatus.INACTIVE,
                VerificationStatus.UNDER_REVIEW,
                false,
                OffsetDateTime.parse("2026-12-25T10:00:00Z"),
                List.of(),
                null,
                null
        );
    }

    @MockitoBean

    private com.mobility.driverservice.service.DriverDocumentService driverDocumentService;


    @MockitoBean

    private com.mobility.driverservice.service.DriverSelfieService driverSelfieService;


    @Test
    void adminCanFetchPendingApplications() throws Exception {

        when(reviewService.getPendingApplications())
                .thenReturn(List.of(sampleResponse()));

        mockMvc.perform(get("/api/v1/driver/admin/kyc")
                .with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].driverId")
                        .value(DRIVER_ID.toString()))
                .andExpect(jsonPath("$[0].userId")
                        .value(USER_ID.toString()))
                .andExpect(jsonPath("$[0].verificationStatus")
                        .value("UNDER_REVIEW"));

        verify(reviewService).getPendingApplications();
    }

    @Test
    void adminCanFetchIndividualApplication() throws Exception {

        when(reviewService.getApplication(DRIVER_ID))
                .thenReturn(sampleResponse());

        mockMvc.perform(get("/api/v1/driver/admin/kyc/{driverId}", DRIVER_ID)
                .with(admin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverId")
                        .value(DRIVER_ID.toString()));

        verify(reviewService).getApplication(DRIVER_ID);
    }

    @Test
    void adminCanApproveIndividualDocument() throws Exception {

        when(reviewService.reviewDocument(
                eq(DRIVER_ID), eq(DOCUMENT_ID), any()))
                .thenReturn(sampleResponse());

        String request = """
                {
                    "approved": true,
                    "reason": null
                }
                """;

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/documents/{documentId}",
                DRIVER_ID,
                DOCUMENT_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content(request))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverId")
                        .value(DRIVER_ID.toString()));

        verify(reviewService).reviewDocument(
                eq(DRIVER_ID), eq(DOCUMENT_ID), any());
    }

    @Test
    void adminCanRejectIndividualDocument() throws Exception {

        when(reviewService.reviewDocument(
                eq(DRIVER_ID), eq(DOCUMENT_ID), any()))
                .thenReturn(sampleResponse());

        String request = """
                {
                    "approved": false,
                    "reason": "Document details are unclear."
                }
                """;

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/documents/{documentId}",
                DRIVER_ID,
                DOCUMENT_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content(request))
                .andExpect(status().isOk());

        verify(reviewService).reviewDocument(
                eq(DRIVER_ID), eq(DOCUMENT_ID), any());
    }

    @Test
    void adminCanApproveCompleteApplication() throws Exception {

        when(reviewService.decideApplication(
                eq(DRIVER_ID), any()))
                .thenReturn(sampleResponse());

        String request = """
                {
                    "approved": true,
                    "reason": null
                }
                """;

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/decision",
                DRIVER_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content(request))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus")
                        .value("UNDER_REVIEW"));

        verify(reviewService).decideApplication(
                eq(DRIVER_ID), any());
    }

    @Test
    void adminCanRejectCompleteApplication() throws Exception {

        when(reviewService.decideApplication(
                eq(DRIVER_ID), any()))
                .thenReturn(sampleResponse());

        String request = """
                {
                    "approved": false,
                    "reason": "Submitted documents could not be verified."
                }
                """;

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/decision",
                DRIVER_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content(request))
                .andExpect(status().isOk());

        verify(reviewService).decideApplication(
                eq(DRIVER_ID), any());
    }

    @Test
    void shouldRejectRequestWhenReasonExceeds500Characters()
            throws Exception {

        String longReason = "A".repeat(501);

        String request = objectMapper.writeValueAsString(
                new DriverKycReviewDecisionRequest() {{
                    setApproved(false);
                    setReason(longReason);
                }}
        );

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/decision",
                DRIVER_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content(request))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(reviewService);
    }

    @Test
    void shouldRejectApplicationDecisionWhenApprovalIsMissing()
            throws Exception {

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/decision",
                DRIVER_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\": null}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.approved")
                        .value("Approval decision is required."));

        verifyNoInteractions(reviewService);
    }

    @Test
    void shouldRejectDocumentDecisionWhenApprovalIsMissing()
            throws Exception {

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/documents/{documentId}",
                DRIVER_ID,
                DOCUMENT_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.approved")
                        .value("Approval decision is required."));

        verifyNoInteractions(reviewService);
    }


    @Test
    void shouldRejectDocumentDecisionWhenReasonExceeds500Characters()
            throws Exception {

        String longReason = "A".repeat(501);

        String request = objectMapper.writeValueAsString(
                new DriverKycReviewDecisionRequest() {{
                    setApproved(false);
                    setReason(longReason);
                }}
        );

        mockMvc.perform(put(
                "/api/v1/driver/admin/kyc/{driverId}/documents/{documentId}",
                DRIVER_ID,
                DOCUMENT_ID)
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content(request))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.reason")
                        .value("Rejection reason cannot exceed 500 characters."));

        verifyNoInteractions(reviewService);
    }

}