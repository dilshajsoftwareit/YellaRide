package com.mobility.driverservice.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.mobility.driverservice.entity.DriverAvailability;
import com.mobility.driverservice.enums.AvailabilityStatus;

@Repository
public interface DriverAvailabilityRepository
        extends JpaRepository<DriverAvailability, UUID> {

    Optional<DriverAvailability> findByDriver_Id(UUID driverId);

    boolean existsByDriver_Id(UUID driverId);

    Optional<DriverAvailability> findByDriver_IdAndAvailabilityStatus(
            UUID driverId,
            AvailabilityStatus availabilityStatus);
}
