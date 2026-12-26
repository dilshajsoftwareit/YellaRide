package com.mobility.driverservice.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.mobility.driverservice.entity.DriverSelfie;

@Repository
public interface DriverSelfieRepository
        extends JpaRepository<DriverSelfie, UUID> {

    Optional<DriverSelfie> findByDriverId(UUID driverId);

    boolean existsByDriverId(UUID driverId);

    void deleteByDriverId(UUID driverId);
}