package com.mobility.driverservice.entity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Method;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class DriverPersonalDetailsTest {

    private DriverPersonalDetails personalDetails;

    @BeforeEach
    void setUp() {
        personalDetails = new DriverPersonalDetails();
    }

    @Test
    void shouldSetAndGetDriver() {
        Driver driver = new Driver();
        UUID driverId = UUID.randomUUID();
        driver.setId(driverId);

        personalDetails.setDriver(driver);

        assertEquals(driver, personalDetails.getDriver());
        assertEquals(driverId, personalDetails.getDriverId());
    }

    @Test
    void shouldReturnNullDriverIdWhenDriverIsNotSet() {
        assertNull(personalDetails.getDriver());
        assertNull(personalDetails.getDriverId());
    }

    @Test
    void shouldSetAndGetAvatarUri() {
        String avatarUri = "https://example.com/avatar.png";

        personalDetails.setAvatarUri(avatarUri);

        assertEquals(avatarUri, personalDetails.getAvatarUri());
    }

    @Test
    void shouldSetAndGetGender() {
        personalDetails.setGender("female");

        assertEquals("female", personalDetails.getGender());
    }

    @Test
    void shouldSetAndGetEmergencyContactPhone() {
        personalDetails.setEmergencyContactPhone("9876543210");

        assertEquals(
                "9876543210",
                personalDetails.getEmergencyContactPhone()
        );
    }

    @Test
    void shouldInitializeCreatedAtAndUpdatedAtOnCreate() throws Exception {
        OffsetDateTime before = OffsetDateTime.now();

        invokeLifecycleMethod("onCreate");

        OffsetDateTime after = OffsetDateTime.now();

        assertNotNull(personalDetails.getCreatedAt());
        assertNotNull(personalDetails.getUpdatedAt());

        assertTrue(
                !personalDetails.getCreatedAt().isBefore(before)
                        && !personalDetails.getCreatedAt().isAfter(after)
        );

        assertEquals(
                personalDetails.getCreatedAt(),
                personalDetails.getUpdatedAt()
        );
    }

    @Test
    void shouldRefreshUpdatedAtOnUpdate() throws Exception {
        OffsetDateTime oldCreatedAt =
                OffsetDateTime.parse("2026-12-20T10:00:00+05:30");

        OffsetDateTime oldUpdatedAt =
                OffsetDateTime.parse("2026-12-21T10:00:00+05:30");

        setTimestamp("createdAt", oldCreatedAt);
        setTimestamp("updatedAt", oldUpdatedAt);

        invokeLifecycleMethod("onUpdate");

        assertEquals(oldCreatedAt, personalDetails.getCreatedAt());
        assertNotNull(personalDetails.getUpdatedAt());
        assertTrue(personalDetails.getUpdatedAt().isAfter(oldUpdatedAt));
    }

    private void invokeLifecycleMethod(String methodName)
            throws Exception {

        Method method =
                DriverPersonalDetails.class.getDeclaredMethod(methodName);

        method.setAccessible(true);
        method.invoke(personalDetails);
    }

    private void setTimestamp(String fieldName, OffsetDateTime value)
            throws Exception {

        var field =
                DriverPersonalDetails.class.getDeclaredField(fieldName);

        field.setAccessible(true);
        field.set(personalDetails, value);
    }
}
