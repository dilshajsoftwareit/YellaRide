package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.*;

import java.lang.reflect.Method;
import java.util.UUID;
import java.util.Optional;
import org.mockito.ArgumentCaptor;
import com.mobility.vehicleservice.dto.VehicleVerificationRequest;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.entity.VehicleVerification;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;

import com.mobility.vehicleservice.controller.VehicleVerificationController;
import com.mobility.vehicleservice.mapper.VehicleVerificationMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleVerificationRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;

@ExtendWith(MockitoExtension.class)
class VehicleVerificationAuthorizationTest {

    @Mock
    private VehicleVerificationRepository verificationRepository;

    @Mock
    private VehicleDocumentRepository documentRepository;

    @Mock
    private VehicleVerificationMapper verificationMapper;

    @Mock
    private AuthenticatedDriverProvider authenticatedDriverProvider;

    private VehicleVerificationService service;

    @BeforeEach
    void setUp() {
        service = new VehicleVerificationService(
                verificationRepository,
                documentRepository,
                verificationMapper,
                authenticatedDriverProvider
        );
    }

    @Test
    void operationsMustNotRecordVerification() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(false);

        assertThrows(
                AccessDeniedException.class,
                () -> service.recordVerification(null)
        );

        verifyNoInteractions(documentRepository, verificationRepository,
                verificationMapper);
    }


    @Test
    void adminIdentityMustBeSavedInBothAuditRecords() {
        UUID adminId = UUID.randomUUID();
        UUID documentId = UUID.randomUUID();

        VehicleVerificationRequest request = new VehicleVerificationRequest();
        request.setDocumentId(documentId);
        request.setVerificationStatus(DocumentVerificationStatus.VERIFIED);
        request.setVerificationSource("MANUAL_ADMIN_REVIEW");

        VehicleDocument document = new VehicleDocument();
        document.setVerificationStatus(DocumentVerificationStatus.UNDER_REVIEW);

        VehicleVerification verification = new VehicleVerification();

        when(authenticatedDriverProvider.isAdmin()).thenReturn(true);
        when(authenticatedDriverProvider.requireAdminId()).thenReturn(adminId);
        when(documentRepository.findByIdForUpdate(documentId))
                .thenReturn(Optional.of(document));
        when(verificationMapper.toEntity(request)).thenReturn(verification);
        when(verificationRepository.save(any(VehicleVerification.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.recordVerification(request);

        ArgumentCaptor<VehicleDocument> documentCaptor =
                ArgumentCaptor.forClass(VehicleDocument.class);
        ArgumentCaptor<VehicleVerification> verificationCaptor =
                ArgumentCaptor.forClass(VehicleVerification.class);

        verify(documentRepository).save(documentCaptor.capture());
        verify(verificationRepository).save(verificationCaptor.capture());

        assertEquals(adminId, documentCaptor.getValue().getVerifiedBy());
        assertEquals(adminId, verificationCaptor.getValue().getVerifiedBy());
        assertNotNull(documentCaptor.getValue().getVerifiedAt());
        assertNotNull(verificationCaptor.getValue().getVerifiedAt());
    }

    @Test
    void operationsMustNotReadVerificationHistory() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(false);

        assertThrows(
                AccessDeniedException.class,
                () -> service.getVerificationHistory(UUID.randomUUID())
        );

        verifyNoInteractions(documentRepository, verificationRepository);
    }

    @Test
    void operationsMustNotReadLatestVerification() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(false);

        assertThrows(
                AccessDeniedException.class,
                () -> service.getLatestVerification(UUID.randomUUID())
        );

        verifyNoInteractions(documentRepository, verificationRepository);
    }

    @Test
    void allControllerEndpointsMustRequireAdminRole() throws Exception {
        assertAdminOnly("recordVerification",
                com.mobility.vehicleservice.dto.VehicleVerificationRequest.class);

        assertAdminOnly("getVerificationHistory", UUID.class);

        assertAdminOnly("getLatestVerification", UUID.class);
    }

    private void assertAdminOnly(
            String methodName,
            Class<?>... parameterTypes) throws Exception {

        Method method = VehicleVerificationController.class
                .getMethod(methodName, parameterTypes);

        PreAuthorize annotation =
                method.getAnnotation(PreAuthorize.class);

        org.junit.jupiter.api.Assertions.assertNotNull(
                annotation,
                methodName + " must declare @PreAuthorize"
        );

        assertEquals(
                "hasRole('ADMIN')",
                annotation.value(),
                methodName + " must be restricted to ADMIN"
        );
    }
}
