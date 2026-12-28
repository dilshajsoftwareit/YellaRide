package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.mobility.driverservice.dto.DriverVehicleRequest;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverVehicleAssignment;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.exception.DriverVehicleAssignmentNotFoundException;
import com.mobility.driverservice.exception.VehicleAlreadyAssignedException;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.repository.DriverVehicleAssignmentRepository;

@ExtendWith(MockitoExtension.class)
class DriverVehicleAssignmentServiceTest {

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverVehicleAssignmentRepository assignmentRepository;

    @InjectMocks
    private DriverVehicleAssignmentService service;

    private UUID userId;
    private UUID driverId;
    private UUID vehicleId;
    private UUID anotherVehicleId;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        driverId = UUID.randomUUID();
        vehicleId = UUID.randomUUID();
        anotherVehicleId = UUID.randomUUID();
    }

    private Driver driver() {
        Driver driver = new Driver();
        driver.setId(driverId);
        driver.setUserId(userId);
        return driver;
    }

    private DriverVehicleRequest request(UUID id) {
        DriverVehicleRequest request = new DriverVehicleRequest();
        request.setVehicleId(id);
        return request;
    }

    private DriverVehicleAssignment assignment(
            UUID assignedDriverId,
            UUID assignedVehicleId) {

        DriverVehicleAssignment assignment =
                new DriverVehicleAssignment();

        assignment.setId(UUID.randomUUID());
        assignment.setDriverId(assignedDriverId);
        assignment.setVehicleId(assignedVehicleId);

        return assignment;
    }

    private void mockDriverLookups() {
        Driver driver = driver();

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.findByIdForUpdate(driverId))
                .thenReturn(Optional.of(driver));
    }

    @Test
    void shouldRejectNullRequest() {
        assertThrows(
                IllegalArgumentException.class,
                () -> service.assignVehicle(userId, null));

        verifyNoInteractions(driverRepository, assignmentRepository);
    }

    @Test
    void shouldRejectRequestWithoutVehicleId() {
        assertThrows(
                IllegalArgumentException.class,
                () -> service.assignVehicle(userId, request(null)));

        verifyNoInteractions(driverRepository, assignmentRepository);
    }

    @Test
    void shouldRejectNullUserId() {
        assertThrows(
                IllegalArgumentException.class,
                () -> service.assignVehicle(null, request(vehicleId)));

        verifyNoInteractions(assignmentRepository);
    }

    @Test
    void shouldRejectAssignmentWhenDriverDoesNotExist() {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> service.assignVehicle(userId, request(vehicleId)));

        verifyNoInteractions(assignmentRepository);
    }

    @Test
    void shouldCreateNewVehicleAssignment() {
        mockDriverLookups();

        when(assignmentRepository.save(any(DriverVehicleAssignment.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.assignVehicle(userId, request(vehicleId));

        ArgumentCaptor<DriverVehicleAssignment> captor =
                ArgumentCaptor.forClass(DriverVehicleAssignment.class);

        verify(assignmentRepository).save(captor.capture());

        DriverVehicleAssignment saved = captor.getValue();

        assertEquals(driverId, saved.getDriverId());
        assertEquals(vehicleId, saved.getVehicleId());
        assertNotNull(response);
    }

    @Test
    void shouldRejectVehicleAlreadyAssignedToAnotherDriver() {
        mockDriverLookups();

        UUID anotherDriverId = UUID.randomUUID();

        when(assignmentRepository.findByVehicleId(vehicleId))
                .thenReturn(Optional.of(
                        assignment(anotherDriverId, vehicleId)));

        assertThrows(
                VehicleAlreadyAssignedException.class,
                () -> service.assignVehicle(userId, request(vehicleId)));

        verify(assignmentRepository, never())
                .save(any(DriverVehicleAssignment.class));

        verify(assignmentRepository, never()).findByDriverId(any());
    }

    @Test
    void shouldReturnExistingAssignmentWhenSameVehicleIsRequested() {
        mockDriverLookups();

        DriverVehicleAssignment existing =
                assignment(driverId, vehicleId);

        when(assignmentRepository.findByVehicleId(vehicleId))
                .thenReturn(Optional.of(existing));

        when(assignmentRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(existing));

        var response = service.assignVehicle(userId, request(vehicleId));

        assertNotNull(response);

        verify(assignmentRepository, never())
                .save(any(DriverVehicleAssignment.class));
    }

    @Test
    void shouldReassignDriverToAnotherVehicle() {
        mockDriverLookups();

        DriverVehicleAssignment existing =
                assignment(driverId, vehicleId);

        when(assignmentRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(existing));

        when(assignmentRepository.save(existing))
                .thenReturn(existing);

        var response =
                service.assignVehicle(userId, request(anotherVehicleId));

        assertEquals(anotherVehicleId, existing.getVehicleId());
        assertNotNull(existing.getAssignedAt());
        assertNotNull(response);

        verify(assignmentRepository).save(existing);
    }

    @Test
    void shouldRetrieveAssignedVehicle() {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver()));

        DriverVehicleAssignment existing =
                assignment(driverId, vehicleId);

        when(assignmentRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(existing));

        var response = service.getAssignedVehicle(userId);

        assertNotNull(response);
        verify(assignmentRepository).findByDriverId(driverId);
    }

    @Test
    void shouldRejectRetrievalWhenDriverDoesNotExist() {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> service.getAssignedVehicle(userId));

        verifyNoInteractions(assignmentRepository);
    }

    @Test
    void shouldRejectRetrievalWhenNoVehicleIsAssigned() {
        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver()));

        when(assignmentRepository.findByDriverId(driverId))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverVehicleAssignmentNotFoundException.class,
                () -> service.getAssignedVehicle(userId));
    }

    @Test
    void shouldRemoveExistingVehicleAssignment() {
        mockDriverLookups();

        DriverVehicleAssignment existing =
                assignment(driverId, vehicleId);

        when(assignmentRepository.findByDriverId(driverId))
                .thenReturn(Optional.of(existing));

        service.removeVehicleAssignment(userId);

        verify(assignmentRepository).delete(existing);
    }

    @Test
    void shouldRejectRemovalWhenNoAssignmentExists() {
        mockDriverLookups();

        when(assignmentRepository.findByDriverId(driverId))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverVehicleAssignmentNotFoundException.class,
                () -> service.removeVehicleAssignment(userId));

        verify(assignmentRepository, never())
                .delete(any(DriverVehicleAssignment.class));
    }
}
