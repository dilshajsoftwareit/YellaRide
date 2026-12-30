package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.entity.VehicleDocumentUploadSession;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.UploadSessionStatus;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.mapper.VehicleDocumentMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;
import com.mobility.vehicleservice.repository.VehicleDocumentUploadSessionRepository;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;
import com.mobility.vehicleservice.storage.S3VehicleDocumentStorageService;
import com.mobility.vehicleservice.storage.VehicleDocumentFileValidator;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class VehicleDocumentUploadSessionServiceTest {

    @Mock
    private VehicleDocumentUploadSessionRepository sessionRepository;

    @Mock
    private VehicleRepository vehicleRepository;

    @Mock
    private VehicleDocumentRepository documentRepository;

    @Mock
    private AuthenticatedDriverProvider authenticatedDriverProvider;

    @Mock
    private S3VehicleDocumentStorageService storageService;

    @Mock
    private VehicleDocumentFileValidator fileValidator;

    @Mock
    private VehicleDocumentMapper documentMapper;

    @InjectMocks
    private VehicleDocumentUploadSessionService service;

    @Test
    void expiredSessionIsMarkedExpiredBeforeReturningGone() {
        UUID driverId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();

        VehicleDocumentUploadSession session =
                mock(VehicleDocumentUploadSession.class);

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(driverId);
        when(sessionRepository.findByIdForUpdate(sessionId))
                .thenReturn(Optional.of(session));
        when(session.getDriverId()).thenReturn(driverId);
        when(session.getSessionStatus()).thenReturn(UploadSessionStatus.PENDING);
        when(session.getExpiresAt())
                .thenReturn(OffsetDateTime.now().minusMinutes(1));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.completeSession(sessionId));

        assertEquals(410, exception.getStatusCode().value());
        verify(session).setSessionStatus(UploadSessionStatus.EXPIRED);
        verify(sessionRepository).saveAndFlush(session);
        verifyNoInteractions(storageService, documentRepository);
    }

    @Test
    void anotherDriverCannotCompleteUploadSession() {
        UUID authenticatedDriverId = UUID.randomUUID();
        UUID sessionOwnerId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();

        VehicleDocumentUploadSession session =
                mock(VehicleDocumentUploadSession.class);

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(authenticatedDriverId);
        when(sessionRepository.findByIdForUpdate(sessionId))
                .thenReturn(Optional.of(session));
        when(session.getDriverId()).thenReturn(sessionOwnerId);

        assertThrows(
                AccessDeniedException.class,
                () -> service.completeSession(sessionId));

        verify(session, never()).setSessionStatus(any());
        verify(sessionRepository, never()).saveAndFlush(any());
        verifyNoInteractions(storageService, documentRepository);
    }

    @Test
    void completedSessionCannotBeCompletedAgain() {
        UUID driverId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();

        VehicleDocumentUploadSession session =
                mock(VehicleDocumentUploadSession.class);

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(driverId);
        when(sessionRepository.findByIdForUpdate(sessionId))
                .thenReturn(Optional.of(session));
        when(session.getDriverId()).thenReturn(driverId);
        when(session.getSessionStatus())
                .thenReturn(UploadSessionStatus.COMPLETED);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.completeSession(sessionId));

        assertEquals(409, exception.getStatusCode().value());
        verifyNoInteractions(storageService, documentRepository);
    }

    @Test
    void unsupportedContentTypeIsRejectedBeforePresigning() {
        UUID driverId = UUID.randomUUID();
        UUID vehicleId = UUID.randomUUID();

        Vehicle vehicle = mock(Vehicle.class);

        when(authenticatedDriverProvider.requireDriverId())
                .thenReturn(driverId);
        when(vehicleRepository.findById(vehicleId))
                .thenReturn(Optional.of(vehicle));
        when(vehicle.getDriverId()).thenReturn(driverId);

        assertThrows(
                IllegalArgumentException.class,
                () -> service.createSession(
                        vehicleId,
                        DocumentType.REGISTRATION_CERTIFICATE,
                        null,
                        null,
                        null,
                        null,
                        "document.txt",
                        "text/plain",
                        1024L));

        verifyNoInteractions(storageService);
        verify(sessionRepository, never()).saveAndFlush(any());
    }
}
