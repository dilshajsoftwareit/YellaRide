package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import com.mobility.vehicleservice.mapper.VehicleDocumentMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;
import com.mobility.vehicleservice.storage.S3VehicleDocumentStorageService;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator;

@ExtendWith(MockitoExtension.class)
class VehicleDocumentAuthorizationTest {
    @Mock VehicleDocumentRepository documentRepository;
    @Mock VehicleRepository vehicleRepository;
    @Mock VehicleDocumentMapper documentMapper;
    @Mock AuthenticatedDriverProvider authenticatedDriverProvider;
    @Mock VehicleDocumentFileValidator fileValidator;
    @Mock S3VehicleDocumentStorageService storageService;

    private VehicleDocumentService createService() {
        return new VehicleDocumentService(
                documentRepository, vehicleRepository, documentMapper,
                authenticatedDriverProvider, fileValidator, storageService);
    }

    @Test
    void operationsCannotReadPendingDocumentQueue() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(false);

        assertThrows(AccessDeniedException.class,
                () -> createService().getPendingDocuments());

        verifyNoInteractions(documentRepository, documentMapper);
    }

    @Test
    void operationsCannotReadDocumentsByStatus() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(false);

        assertThrows(AccessDeniedException.class,
                () -> createService().getDocumentsByStatus(
                        com.mobility.vehicleservice.enums.DocumentVerificationStatus.PENDING));

        verifyNoInteractions(documentRepository, documentMapper);
    }

    @Test
    void adminCanReadPendingDocumentQueue() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(true);

        createService().getPendingDocuments();

        verify(documentRepository).findAllByVerificationStatusIn(anyList());
    }
}
