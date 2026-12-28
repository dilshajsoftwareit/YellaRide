package com.mobility.driverservice.entity;

import static org.junit.jupiter.api.Assertions.*;

import java.lang.reflect.Field;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.mobility.driverservice.enums.DriverDocumentStatus;

class DriverEntityLifecycleTest {

    private static void setPrivateField(Object target, String fieldName, Object value) {
        try {
            Field field = target.getClass().getDeclaredField(fieldName);
            field.setAccessible(true);
            field.set(target, value);
        } catch (ReflectiveOperationException exception) {
            throw new AssertionError(
                "Unable to set field '" + fieldName + "' on "
                    + target.getClass().getSimpleName(),
                exception
            );
        }
    }

    @Test
    void driverCreationAndUpdateSetTimestamps() {
        Driver driver = new Driver();

        driver.onCreate();

        assertNotNull(driver.getCreatedAt());
        assertNotNull(driver.getUpdatedAt());
        assertEquals(driver.getCreatedAt(), driver.getUpdatedAt());

        OffsetDateTime previous = driver.getUpdatedAt();
        driver.onUpdate();

        assertFalse(driver.getUpdatedAt().isBefore(previous));
    }

    @Test
    void availabilityCreationAndUpdateSetTimestamps() {
        DriverAvailability entity = new DriverAvailability();

        entity.onCreate();

        assertNotNull(entity.getCreatedAt());
        assertNotNull(entity.getUpdatedAt());
        assertEquals(entity.getCreatedAt(), entity.getUpdatedAt());

        OffsetDateTime previous = entity.getUpdatedAt();
        entity.onUpdate();

        assertFalse(entity.getUpdatedAt().isBefore(previous));
    }

    @Test
    void documentCreationGeneratesIdAndDefaultValues() {
        DriverDocument entity = new DriverDocument();

        entity.onCreate();

        assertNotNull(entity.getId());
        assertNotNull(entity.getCreatedAt());
        assertNotNull(entity.getUploadedAt());
        assertNotNull(entity.getUpdatedAt());
        assertEquals(DriverDocumentStatus.UPLOADED, entity.getStatus());
    }

    @Test
    void documentCreationPreservesExistingIdAndTimestampsAndStatus() {
        DriverDocument entity = new DriverDocument();
        UUID id = UUID.randomUUID();
        OffsetDateTime created = OffsetDateTime.now().minusDays(2);
        OffsetDateTime uploaded = OffsetDateTime.now().minusDays(1);

        entity.setId(id);
        setPrivateField(entity, "createdAt", created);
        setPrivateField(entity, "uploadedAt", uploaded);
        entity.setStatus(DriverDocumentStatus.PENDING);

        entity.onCreate();

        assertEquals(id, entity.getId());
        assertEquals(created, entity.getCreatedAt());
        assertEquals(uploaded, entity.getUploadedAt());
        assertEquals(DriverDocumentStatus.PENDING, entity.getStatus());
        assertNotNull(entity.getUpdatedAt());
    }

    @Test
    void documentUpdateChangesUpdatedTimestamp() {
        DriverDocument entity = new DriverDocument();
        entity.onCreate();

        OffsetDateTime previous = entity.getUpdatedAt();
        entity.onUpdate();

        assertFalse(entity.getUpdatedAt().isBefore(previous));
    }

    @Test
    void payoutCreationGeneratesIdAndTimestamps() {
        DriverPayoutDetails entity = new DriverPayoutDetails();

        entity.onCreate();

        assertNotNull(entity.getId());
        assertNotNull(entity.getCreatedAt());
        assertNotNull(entity.getUpdatedAt());
        assertFalse(entity.isVerified());
    }

    @Test
    void payoutCreationPreservesExistingIdAndCreatedTimestamp() {
        DriverPayoutDetails entity = new DriverPayoutDetails();
        UUID id = UUID.randomUUID();
        OffsetDateTime created = OffsetDateTime.now().minusDays(2);

        entity.setId(id);
        setPrivateField(entity, "createdAt", created);

        entity.onCreate();

        assertEquals(id, entity.getId());
        assertEquals(created, entity.getCreatedAt());
        assertNotNull(entity.getUpdatedAt());
    }

    @Test
    void payoutUpdateChangesUpdatedTimestamp() {
        DriverPayoutDetails entity = new DriverPayoutDetails();
        entity.onCreate();

        OffsetDateTime previous = entity.getUpdatedAt();
        entity.onUpdate();

        assertFalse(entity.getUpdatedAt().isBefore(previous));
    }

    @Test
    void personalDetailsCreationAndUpdateSetTimestamps() {
        DriverPersonalDetails entity = new DriverPersonalDetails();

        entity.onCreate();

        assertNotNull(entity.getCreatedAt());
        assertNotNull(entity.getUpdatedAt());
        assertEquals(entity.getCreatedAt(), entity.getUpdatedAt());

        OffsetDateTime previous = entity.getUpdatedAt();
        entity.onUpdate();

        assertFalse(entity.getUpdatedAt().isBefore(previous));
    }

    @Test
    void selfieCreationGeneratesIdAndTimestamps() {
        DriverSelfie entity = new DriverSelfie();

        entity.onCreate();

        assertNotNull(entity.getId());
        assertNotNull(entity.getCreatedAt());
        assertNotNull(entity.getUpdatedAt());
    }

    @Test
    void selfieCreationPreservesExistingIdAndCreatedTimestamp() {
        DriverSelfie entity = new DriverSelfie();
        UUID id = UUID.randomUUID();
        OffsetDateTime created = OffsetDateTime.now().minusDays(2);

        setPrivateField(entity, "id", id);
        setPrivateField(entity, "createdAt", created);

        entity.onCreate();

        assertEquals(id, entity.getId());
        assertEquals(created, entity.getCreatedAt());
        assertNotNull(entity.getUpdatedAt());
    }

    @Test
    void selfieUpdateChangesUpdatedTimestamp() {
        DriverSelfie entity = new DriverSelfie();
        entity.onCreate();

        OffsetDateTime previous = entity.getUpdatedAt();
        entity.onUpdate();

        assertFalse(entity.getUpdatedAt().isBefore(previous));
    }

    @Test
    void vehicleAssignmentCreationGeneratesIdAndAssignedTimestamp() {
        DriverVehicleAssignment entity = new DriverVehicleAssignment();

        entity.onCreate();

        assertNotNull(entity.getId());
        assertNotNull(entity.getAssignedAt());
        assertNotNull(entity.getUpdatedAt());
    }

    @Test
    void vehicleAssignmentCreationPreservesExistingIdAndAssignedTimestamp() {
        DriverVehicleAssignment entity = new DriverVehicleAssignment();
        UUID id = UUID.randomUUID();
        OffsetDateTime assigned = OffsetDateTime.now().minusDays(2);

        entity.setId(id);
        entity.setAssignedAt(assigned);

        entity.onCreate();

        assertEquals(id, entity.getId());
        assertEquals(assigned, entity.getAssignedAt());
        assertNotNull(entity.getUpdatedAt());
    }

    @Test
    void vehicleAssignmentUpdateChangesUpdatedTimestamp() {
        DriverVehicleAssignment entity = new DriverVehicleAssignment();
        entity.onCreate();

        OffsetDateTime previous = entity.getUpdatedAt();
        entity.onUpdate();

        assertFalse(entity.getUpdatedAt().isBefore(previous));
    }
}
