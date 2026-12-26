
package com.mobility.driverservice.service;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.driverservice.dto.DriverVehicleRequest;
import com.mobility.driverservice.dto.DriverVehicleResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverVehicleAssignment;
import com.mobility.driverservice.exception.DriverNotFoundException;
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

    /**
     * Assigns a vehicle to a driver.
     * A driver can have only one assigned vehicle.
     * A vehicle can belong to only one driver.
     */
    @Transactional
    public DriverVehicleResponse assignVehicle(
            UUID userId,
            DriverVehicleRequest request) {

        if (request == null || request.getVehicleId() == null) {
            throw new IllegalArgumentException(
                    "Vehicle ID is required."
            );
        }

        Driver driver = getDriverByUserId(userId);

        UUID driverId = driver.getId();
        UUID vehicleId = request.getVehicleId();

        if (assignmentRepository.existsByDriverId(driverId)) {
            throw new IllegalStateException(
                    "A vehicle is already assigned to this driver."
            );
        }

        if (assignmentRepository.existsByVehicleId(vehicleId)) {
            throw new IllegalStateException(
                    "This vehicle is already assigned to another driver."
            );
        }

        DriverVehicleAssignment assignment =
                new DriverVehicleAssignment();

        assignment.setDriverId(driverId);
        assignment.setVehicleId(vehicleId);

        DriverVehicleAssignment saved =
                assignmentRepository.save(assignment);

        return mapToResponse(saved);
    }

    /**
     * Retrieves the vehicle assigned to a driver.
     */
    @Transactional(readOnly = true)
    public DriverVehicleResponse getAssignedVehicle(UUID userId) {

        Driver driver = getDriverByUserId(userId);

        DriverVehicleAssignment assignment =
                assignmentRepository.findByDriverId(driver.getId())
                        .orElseThrow(() ->
                                new IllegalStateException(
                                        "No vehicle is assigned to this driver."
                                )
                        );

        return mapToResponse(assignment);
    }

    /**
     * Removes the vehicle assignment for a driver.
     */
    @Transactional
    public void removeVehicleAssignment(UUID userId) {

        Driver driver = getDriverByUserId(userId);

        DriverVehicleAssignment assignment =
                assignmentRepository.findByDriverId(driver.getId())
                        .orElseThrow(() ->
                                new IllegalStateException(
                                        "No vehicle assignment found for this driver."
                                )
                        );

        assignmentRepository.delete(assignment);
    }

    /**
     * Finds the driver using the associated user ID.
     */
    private Driver getDriverByUserId(UUID userId) {

        if (userId == null) {
            throw new IllegalArgumentException(
                    "User ID is required."
            );
        }

        return driverRepository.findByUserId(userId)
                .orElseThrow(() ->
                        new DriverNotFoundException(
                                "Driver profile not found for user: " + userId
                        )
                );
    }

    /**
     * Converts the entity into a response DTO.
     */
    private DriverVehicleResponse mapToResponse(
            DriverVehicleAssignment assignment) {

        return new DriverVehicleResponse(
                assignment.getDriverId(),
                assignment.getVehicleId(),
                assignment.getAssignedAt()
        );
    }
}
