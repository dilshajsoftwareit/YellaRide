package com.mobility.driverservice.service;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.driverservice.dto.DriverVehicleRequest;
import com.mobility.driverservice.dto.DriverVehicleResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverVehicleAssignment;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.exception.DriverVehicleAssignmentNotFoundException;
import com.mobility.driverservice.exception.VehicleAlreadyAssignedException;
import com.mobility.driverservice.repository.DriverRepository;
import com.mobility.driverservice.repository.DriverVehicleAssignmentRepository;

@Service
public class DriverVehicleAssignmentService {

    private final DriverRepository driverRepository;
    private final DriverVehicleAssignmentRepository assignmentRepository;

    public DriverVehicleAssignmentService(
            DriverRepository driverRepository,
            DriverVehicleAssignmentRepository assignmentRepository) {
        this.driverRepository = driverRepository;
        this.assignmentRepository = assignmentRepository;
    }

    @Transactional
    public DriverVehicleResponse assignVehicle(UUID userId, DriverVehicleRequest request) {
        if (request == null || request.getVehicleId() == null) {
            throw new IllegalArgumentException("Vehicle ID is required.");
        }

        Driver driver = getDriverByUserIdForUpdate(userId);
        UUID driverId = driver.getId();
        UUID vehicleId = request.getVehicleId();

        assignmentRepository.findByVehicleId(vehicleId)
                .filter(existing -> !existing.getDriverId().equals(driverId))
                .ifPresent(existing -> {
                    throw new VehicleAlreadyAssignedException(
                            "This vehicle is already assigned to another driver."
                    );
                });

        return assignmentRepository.findByDriverId(driverId)
                .map(existing -> updateExistingAssignment(existing, vehicleId))
                .orElseGet(() -> createAssignment(driverId, vehicleId));
    }

    private DriverVehicleResponse updateExistingAssignment(
            DriverVehicleAssignment existing, UUID vehicleId) {
        if (existing.getVehicleId().equals(vehicleId)) {
            return mapToResponse(existing);
        }

        existing.setVehicleId(vehicleId);
        existing.setAssignedAt(OffsetDateTime.now());

        return mapToResponse(assignmentRepository.save(existing));
    }

    private DriverVehicleResponse createAssignment(UUID driverId, UUID vehicleId) {
        DriverVehicleAssignment assignment = new DriverVehicleAssignment();
        assignment.setDriverId(driverId);
        assignment.setVehicleId(vehicleId);
        return mapToResponse(assignmentRepository.save(assignment));
    }

    @Transactional(readOnly = true)
    public DriverVehicleResponse getAssignedVehicle(UUID userId) {
        Driver driver = getDriverByUserId(userId);

        DriverVehicleAssignment assignment =
                assignmentRepository.findByDriverId(driver.getId())
                        .orElseThrow(() ->
                                new DriverVehicleAssignmentNotFoundException(
                                        "No vehicle is currently assigned to this driver."
                                )
                        );

        return mapToResponse(assignment);
    }

    @Transactional
    public void removeVehicleAssignment(UUID userId) {
        Driver driver = getDriverByUserIdForUpdate(userId);

        DriverVehicleAssignment assignment =
                assignmentRepository.findByDriverId(driver.getId())
                        .orElseThrow(() ->
                                new DriverVehicleAssignmentNotFoundException(
                                        "No vehicle assignment exists for this driver."
                                )
                        );

        assignmentRepository.delete(assignment);
    }

    private Driver getDriverByUserId(UUID userId) {
        if (userId == null) {
            throw new IllegalArgumentException("User ID is required.");
        }

        return driverRepository.findByUserId(userId)
                .orElseThrow(() ->
                        new DriverNotFoundException(
                                "Driver profile not found for user: " + userId
                        )
                );
    }

    private Driver getDriverByUserIdForUpdate(UUID userId) {
        Driver driver = getDriverByUserId(userId);

        return driverRepository.findByIdForUpdate(driver.getId())
                .orElseThrow(() ->
                        new DriverNotFoundException("Driver profile no longer exists.")
                );
    }

    private DriverVehicleResponse mapToResponse(DriverVehicleAssignment assignment) {
        return new DriverVehicleResponse(
                assignment.getDriverId(),
                assignment.getVehicleId(),
                assignment.getAssignedAt()
        );
    }
}
