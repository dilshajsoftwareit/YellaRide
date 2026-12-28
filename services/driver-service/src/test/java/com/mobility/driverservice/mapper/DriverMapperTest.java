package com.mobility.driverservice.mapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.mobility.driverservice.dto.DriverRegistrationRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.dto.DriverUpdateRequest;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;

class DriverMapperTest {

    private DriverMapper driverMapper;

    @BeforeEach
    void setUp() {
        driverMapper = new DriverMapper();
    }

    @Test
    void shouldConvertRegistrationRequestToDriverEntity() {
        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        request.setLicenseNumber("  ap0120230001234  ");

        Driver driver = driverMapper.toEntity(request);

        assertNotNull(driver);
        assertEquals("AP0120230001234", driver.getLicenseNumber());
    }

    @Test
    void shouldCreateDriverWithNullLicenseWhenRegistrationLicenseIsNull() {
        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        request.setLicenseNumber(null);

        Driver driver = driverMapper.toEntity(request);

        assertNotNull(driver);
        assertNull(driver.getLicenseNumber());
    }

    @Test
    void shouldCreateDriverWithNullLicenseWhenRegistrationLicenseIsBlank() {
        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        request.setLicenseNumber("   ");

        Driver driver = driverMapper.toEntity(request);

        assertNotNull(driver);
        assertNull(driver.getLicenseNumber());
    }

    @Test
    void shouldConvertDriverEntityToResponse() {
        UUID driverId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();

        OffsetDateTime createdAt =
                OffsetDateTime.parse("2026-12-20T10:00:00+05:30");

        OffsetDateTime updatedAt =
                OffsetDateTime.parse("2026-12-25T12:30:00+05:30");

        Driver driver = new Driver();
        driver.setId(driverId);
        driver.setUserId(userId);
        driver.setLicenseNumber("AP0120230001234");
        driver.setDriverStatus(DriverStatus.ACTIVE);
        driver.setVerificationStatus(VerificationStatus.APPROVED);

        DriverResponse response = driverMapper.toResponse(driver);

        assertNotNull(response);
        assertEquals(driverId, response.getId());
        assertEquals(userId, response.getUserId());
        assertEquals("AP0120230001234", response.getLicenseNumber());
        assertEquals(DriverStatus.ACTIVE, response.getDriverStatus());
        assertEquals(
                VerificationStatus.APPROVED,
                response.getVerificationStatus()
        );

        // The entity timestamp fields are not publicly settable.
        // Their default values are null in this unit test.
        assertNull(response.getCreatedAt());
        assertNull(response.getUpdatedAt());
    }

    @Test
    void shouldUpdateExistingDriverLicenseNumber() {
        Driver driver = new Driver();
        driver.setLicenseNumber("OLD123");

        DriverUpdateRequest request = new DriverUpdateRequest();
        request.setLicenseNumber("  ap0120230005678  ");

        driverMapper.updateEntity(driver, request);

        assertEquals("AP0120230005678", driver.getLicenseNumber());
    }

    @Test
    void shouldPreserveExistingLicenseWhenUpdateLicenseIsNull() {
        Driver driver = new Driver();
        driver.setLicenseNumber("AP0120230001234");

        DriverUpdateRequest request = new DriverUpdateRequest();
        request.setLicenseNumber(null);

        driverMapper.updateEntity(driver, request);

        assertEquals("AP0120230001234", driver.getLicenseNumber());
    }

    @Test
    void shouldPreserveExistingLicenseWhenUpdateLicenseIsBlank() {
        Driver driver = new Driver();
        driver.setLicenseNumber("AP0120230001234");

        DriverUpdateRequest request = new DriverUpdateRequest();
        request.setLicenseNumber("   ");

        driverMapper.updateEntity(driver, request);

        assertEquals("AP0120230001234", driver.getLicenseNumber());
    }
}
