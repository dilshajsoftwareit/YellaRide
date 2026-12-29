package com.mobility.driverservice.repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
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

    @Modifying
    @Query("""
            UPDATE DriverAvailability availability
            SET availability.connectivityStatus =
                    com.mobility.driverservice.enums.ConnectivityStatus.DISCONNECTED
            WHERE availability.connectivityStatus =
                    com.mobility.driverservice.enums.ConnectivityStatus.CONNECTED
              AND availability.lastHeartbeatAt IS NOT NULL
              AND availability.lastHeartbeatAt < :cutoff
            """)
    int disconnectStaleHeartbeats(
            @Param("cutoff") OffsetDateTime cutoff);
}
