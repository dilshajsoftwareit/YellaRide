package com.mobility.driverservice.mapper;

import static org.junit.jupiter.api.Assertions.*;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.mobility.driverservice.dto.AvailabilityResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverAvailability;
import com.mobility.driverservice.enums.AvailabilityStatus;

class DriverAvailabilityMapperTest {

    private final DriverAvailabilityMapper mapper =
            new DriverAvailabilityMapper();

    @Test
    void shouldMapAllAvailabilityFields() {
        UUID driverId = UUID.randomUUID();
        OffsetDateTime lastActiveAt = OffsetDateTime.now().minusMinutes(5);
        OffsetDateTime updatedAt = OffsetDateTime.now();

        Driver driver = new Driver();
        driver.setId(driverId);

        DriverAvailability availability = new DriverAvailability();
        availability.setDriver(driver);
        availability.setAvailabilityStatus(AvailabilityStatus.values()[0]);
        availability.setLastActiveAt(lastActiveAt);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertEquals(driverId, response.getDriverId());
        assertEquals(
                AvailabilityStatus.values()[0],
                response.getAvailabilityStatus()
        );
        assertEquals(lastActiveAt, response.getLastActiveAt());
        assertNull(response.getUpdatedAt());
    }

    @Test
    void shouldNotMarkDriverDispatchEligibleWhenTrainingIsIncomplete() {
        Driver driver = new Driver();
        driver.setId(UUID.randomUUID());
        driver.setDriverStatus(com.mobility.driverservice.enums.DriverStatus.ACTIVE);
        driver.setVerificationStatus(com.mobility.driverservice.enums.VerificationStatus.APPROVED);
        driver.setTrainingCompleted(false);

        DriverAvailability availability = new DriverAvailability();
        availability.setDriver(driver);
        availability.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);
        availability.setConnectivityStatus(
                com.mobility.driverservice.enums.ConnectivityStatus.CONNECTED);
        availability.setOnlinePreference(true);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldMapNullOptionalTimestamps() {
        Driver driver = new Driver();
        driver.setId(UUID.randomUUID());

        DriverAvailability availability = new DriverAvailability();
        availability.setDriver(driver);
        availability.setLastActiveAt(null);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertEquals(driver.getId(), response.getDriverId());
        assertNull(response.getLastActiveAt());
        assertNull(response.getUpdatedAt());
    }
}
