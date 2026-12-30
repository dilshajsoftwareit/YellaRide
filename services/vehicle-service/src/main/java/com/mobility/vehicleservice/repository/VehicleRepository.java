
package com.mobility.vehicleservice.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.mobility.vehicleservice.entity.Vehicle;

import jakarta.persistence.LockModeType;

public interface VehicleRepository extends JpaRepository<Vehicle, UUID> {

    boolean existsByRegistrationNumberIgnoreCase(String registrationNumber);

    List<Vehicle> findAllByDriverId(UUID driverId);

    Optional<Vehicle> findFirstByDriverIdOrderByCreatedAtDesc(
            UUID driverId);


    /**
     * Lock the vehicle row while creating an ownership consent request.
     * Prevents concurrent consent creation for the same vehicle.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT v
            FROM Vehicle v
            WHERE v.id = :vehicleId
            """)
    Optional<Vehicle> findByIdForUpdate(
            @Param("vehicleId") UUID vehicleId);

    /**
     * Mark vehicle owner consent as verified.
     * Explicitly updates the updatedAt timestamp because bulk JPQL
     * updates bypass entity lifecycle callbacks.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Vehicle v
            SET v.ownerConsentVerified = true,
                v.updatedAt = CURRENT_TIMESTAMP
            WHERE v.id = :vehicleId
            """)
    int markOwnerConsentVerified(
            @Param("vehicleId") UUID vehicleId);
}
