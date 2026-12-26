package com.mobility.driverservice.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.mobility.driverservice.entity.DriverPayoutDetails;

@Repository
public interface DriverPayoutDetailsRepository
        extends JpaRepository<DriverPayoutDetails, UUID> {

    Optional<DriverPayoutDetails> findByDriverId(UUID driverId);

    boolean existsByDriverId(UUID driverId);
}
