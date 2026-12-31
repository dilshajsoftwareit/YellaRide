
package com.mobility.driverservice.mapper;

import static org.junit.jupiter.api.Assertions.*;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.mobility.driverservice.dto.AvailabilityResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverAvailability;
import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.enums.ConnectivityStatus;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;

class DriverAvailabilityMapperTest {

    private final DriverAvailabilityMapper mapper =
            new DriverAvailabilityMapper();

    private Driver driver;
    private DriverAvailability availability;

    private final UUID driverId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        driver = new Driver();
        driver.setId(driverId);
        driver.setDriverStatus(DriverStatus.ACTIVE);
        driver.setVerificationStatus(VerificationStatus.APPROVED);
        driver.setTrainingCompleted(true);

        availability = new DriverAvailability();
        availability.setDriver(driver);
        availability.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);
        availability.setOnlinePreference(true);
        availability.setConnectivityStatus(ConnectivityStatus.CONNECTED);
    }

    @Test
    void shouldMapAllAvailabilityFieldsAndMarkEligibleDriver() {
        OffsetDateTime lastActive = OffsetDateTime.now().minusMinutes(5);
        OffsetDateTime heartbeat = OffsetDateTime.now().minusSeconds(30);
        OffsetDateTime updated = OffsetDateTime.now();

        availability.setLastActiveAt(lastActive);
        availability.setLastHeartbeatAt(heartbeat);
        ReflectionTestUtils.setField(availability, "updatedAt", updated);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertEquals(driverId, response.getDriverId());
        assertEquals(AvailabilityStatus.AVAILABLE,
                response.getAvailabilityStatus());
        assertTrue(response.isOnline());
        assertEquals(ConnectivityStatus.CONNECTED,
                response.getConnectivityStatus());
        assertEquals(lastActive, response.getLastActiveAt());
        assertEquals(heartbeat, response.getLastHeartbeatAt());
        assertEquals(updated, response.getUpdatedAt());
        assertTrue(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkOfflineDriverDispatchEligible() {
        availability.setAvailabilityStatus(AvailabilityStatus.OFFLINE);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkBusyDriverDispatchEligible() {
        availability.setAvailabilityStatus(AvailabilityStatus.BUSY);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkDisconnectedDriverDispatchEligible() {
        availability.setConnectivityStatus(ConnectivityStatus.DISCONNECTED);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkDriverDispatchEligibleWhenOnlinePreferenceIsFalse() {
        availability.setOnlinePreference(false);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
        assertFalse(response.isOnline());
    }

    @Test
    void shouldNotMarkInactiveDriverDispatchEligible() {
        driver.setDriverStatus(DriverStatus.INACTIVE);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkSuspendedDriverDispatchEligible() {
        driver.setDriverStatus(DriverStatus.SUSPENDED);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkDriverWithPendingKycDispatchEligible() {
        driver.setVerificationStatus(VerificationStatus.PENDING);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkDriverWithRejectedKycDispatchEligible() {
        driver.setVerificationStatus(VerificationStatus.REJECTED);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldNotMarkDriverDispatchEligibleWhenTrainingIsIncomplete() {
        Driver driver = new Driver();
        driver.setId(UUID.randomUUID());
        driver.setDriverStatus(DriverStatus.ACTIVE);
        driver.setVerificationStatus(VerificationStatus.APPROVED);
        driver.setTrainingCompleted(false);

        DriverAvailability availability = new DriverAvailability();
        availability.setDriver(driver);
        availability.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);
        availability.setConnectivityStatus(ConnectivityStatus.CONNECTED);
        availability.setOnlinePreference(true);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertFalse(response.isDispatchEligible());
    }

    @Test
    void shouldMapNullOptionalTimestamps() {
        availability.setLastActiveAt(null);
        availability.setLastHeartbeatAt(null);

        AvailabilityResponse response = mapper.toResponse(availability);

        assertEquals(driverId, response.getDriverId());
        assertNull(response.getLastActiveAt());
        assertNull(response.getLastHeartbeatAt());
        assertNull(response.getUpdatedAt());
    }
}
