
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
 
    // Find availability using driver ID
    Optional<DriverAvailability> findByDriver_Id(UUID driverId);
 
    // Check whether an availability record exists
    boolean existsByDriver_Id(UUID driverId);
 
    // Find drivers based on availability status
    Optional<DriverAvailability> findByDriver_IdAndAvailabilityStatus(
            UUID driverId,
            AvailabilityStatus availabilityStatus
    );
}
