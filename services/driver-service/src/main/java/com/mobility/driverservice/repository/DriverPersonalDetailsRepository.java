
package com.mobility.driverservice.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.mobility.driverservice.entity.DriverPersonalDetails;

@Repository
public interface DriverPersonalDetailsRepository
        extends JpaRepository<DriverPersonalDetails, UUID> {

    // Find personal details using the associated driver's ID
    Optional<DriverPersonalDetails> findByDriver_Id(UUID driverId);

    // Check whether personal details already exist for a driver
    boolean existsByDriver_Id(UUID driverId);
}
