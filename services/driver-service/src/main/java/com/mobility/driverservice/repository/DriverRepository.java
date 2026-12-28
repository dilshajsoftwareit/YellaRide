package com.mobility.driverservice.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.enums.VerificationStatus;

import jakarta.persistence.LockModeType;

@Repository
public interface DriverRepository extends JpaRepository<Driver, UUID> {

    Optional<Driver> findByUserId(UUID userId);

    boolean existsByUserId(UUID userId);

    boolean existsByLicenseNumber(String licenseNumber);

    boolean existsByLicenseNumberAndIdNot(String licenseNumber, UUID id);

    List<Driver> findAllByVerificationStatusOrderByCreatedAtAsc(
            VerificationStatus verificationStatus);

    /**
     * Locks the driver row to serialize availability changes for that driver.
     * This also protects first-time availability record creation, when no
     * driver_availability row exists yet.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM Driver d WHERE d.id = :driverId")
    Optional<Driver> findByIdForUpdate(
            @Param("driverId") UUID driverId);
}
