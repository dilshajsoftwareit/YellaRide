package com.mobility.vehicleservice.controller;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.service.VehicleDocumentUploadSessionService;
import com.mobility.vehicleservice.service.VehicleDocumentUploadSessionService.UploadSessionCreatedResponse;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;

class VehicleDocumentUploadSessionControllerTest {

    private VehicleDocumentUploadSessionService service;
    private MockMvc mockMvc;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        service = mock(VehicleDocumentUploadSessionService.class);
        objectMapper = new ObjectMapper().findAndRegisterModules();

        LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();

        mockMvc = MockMvcBuilders
                .standaloneSetup(
                        new VehicleDocumentUploadSessionController(service))
                .setValidator(validator)
                .build();
    }

    @Test
    void createSessionReturnsCreatedResponse() throws Exception {
        UUID vehicleId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();

        when(service.createSession(
                eq(vehicleId),
                eq(DocumentType.REGISTRATION_CERTIFICATE),
                isNull(),
                isNull(),
                isNull(),
                isNull(),
                eq("rc.pdf"),
                eq("application/pdf"),
                eq(1024L)))
                .thenReturn(new UploadSessionCreatedResponse(
                        sessionId,
                        "https://example.test/upload",
                        "application/pdf",
                        1024L,
                        OffsetDateTime.now().plusMinutes(10),
                        600L));

        String request = """
                {
                  "vehicleId": "%s",
                  "documentType": "REGISTRATION_CERTIFICATE",
                  "originalFileName": "rc.pdf",
                  "contentType": "application/pdf",
                  "expectedFileSizeBytes": 1024
                }
                """.formatted(vehicleId);

        mockMvc.perform(post("/kyc/upload-sessions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sessionId").value(sessionId.toString()))
                .andExpect(jsonPath("$.uploadUrl").value(
                        "https://example.test/upload"));

        verify(service).createSession(
                vehicleId,
                DocumentType.REGISTRATION_CERTIFICATE,
                null,
                null,
                null,
                null,
                "rc.pdf",
                "application/pdf",
                1024L);
    }

    @Test
    void completeSessionReturnsDocumentResponse() throws Exception {
        UUID sessionId = UUID.randomUUID();
        VehicleDocumentResponse response = mock(VehicleDocumentResponse.class);

        when(service.completeSession(sessionId)).thenReturn(response);

        mockMvc.perform(post(
                        "/kyc/upload-sessions/{sessionId}/complete",
                        sessionId))
                .andExpect(status().isOk());

        verify(service).completeSession(sessionId);
    }

    @Test
    void createSessionRejectsMissingRequiredFields() throws Exception {
        String request = """
                {
                  "documentType": "REGISTRATION_CERTIFICATE",
                  "originalFileName": "",
                  "contentType": "application/pdf",
                  "expectedFileSizeBytes": 0
                }
                """;

        mockMvc.perform(post("/kyc/upload-sessions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(service);
    }
}
