
package com.mobility.driverservice.mapper;

import java.util.Locale;

import org.springframework.stereotype.Component;

import com.mobility.driverservice.dto.DriverRegistrationRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.dto.DriverUpdateRequest;
import com.mobility.driverservice.entity.Driver;

@Component
public class DriverMapper {

    // Convert Registration Request DTO to Driver Entity.
    // The authenticated user ID is assigned by DriverService.
    public Driver toEntity(DriverRegistrationRequest request) {

        Driver driver = new Driver();

        if (request.getLicenseNumber() != null
                && !request.getLicenseNumber().isBlank()) {

            driver.setLicenseNumber(
                    request.getLicenseNumber()
                            .trim()
                            .toUpperCase(Locale.ROOT)
            );
        }

        return driver;
    }

    // Convert Driver Entity to Response DTO.
    public DriverResponse toResponse(Driver driver) {

        DriverResponse response = new DriverResponse();

        response.setId(driver.getId());
        response.setUserId(driver.getUserId());
        response.setLicenseNumber(driver.getLicenseNumber());
        response.setDriverStatus(driver.getDriverStatus());
        response.setVerificationStatus(driver.getVerificationStatus());
        response.setCreatedAt(driver.getCreatedAt());
        response.setUpdatedAt(driver.getUpdatedAt());

        return response;
    }

    // Update existing Driver Entity.
    public void updateEntity(
            Driver driver,
            DriverUpdateRequest request) {

        if (request.getLicenseNumber() != null
                && !request.getLicenseNumber().isBlank()) {

            driver.setLicenseNumber(
                    request.getLicenseNumber()
                            .trim()
                            .toUpperCase(Locale.ROOT)
            );
        }
    }
}
