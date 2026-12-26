package com.mobility.driverservice.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.mobility.driverservice.entity.DriverVehicleAssignment;

@Repository
public interface DriverVehicleAssignmentRepository
        extends JpaRepository<DriverVehicleAssignment, UUID> {

    Optional<DriverVehicleAssignment> findByDriverId(UUID driverId);

    Optional<DriverVehicleAssignment> findByVehicleId(UUID vehicleId);

    boolean existsByDriverId(UUID driverId);

    boolean existsByVehicleId(UUID vehicleId);

    void deleteByDriverId(UUID driverId);
}