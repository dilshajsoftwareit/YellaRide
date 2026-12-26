
package com.mobility.driverservice.service;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.AvailabilityRequest;
import com.mobility.driverservice.dto.AvailabilityResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverAvailability;
import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.mapper.DriverAvailabilityMapper;
import com.mobility.driverservice.repository.DriverAvailabilityRepository;
import com.mobility.driverservice.repository.DriverRepository;

@Service
@Transactional
public class DriverAvailabilityService {

    private final DriverAvailabilityRepository availabilityRepository;
    private final DriverRepository driverRepository;
    private final DriverAvailabilityMapper availabilityMapper;

    public DriverAvailabilityService(
            DriverAvailabilityRepository availabilityRepository,
            DriverRepository driverRepository,
            DriverAvailabilityMapper availabilityMapper) {

        this.availabilityRepository = availabilityRepository;
        this.driverRepository = driverRepository;
        this.availabilityMapper = availabilityMapper;
    }

    // 1. Update driver availability
    public AvailabilityResponse updateAvailability(
            UUID driverId,
            AvailabilityRequest request) {

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Availability request is required"
            );
        }

        Driver driver = getDriver(driverId);

        AvailabilityStatus requestedStatus =
                request.getAvailabilityStatus();

        if (requestedStatus == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Availability status is required"
            );
        }

        DriverAvailability availability =
                getOrCreateAvailability(driver);

        // Only approved and active drivers can go online.
        if (requestedStatus == AvailabilityStatus.AVAILABLE) {

            validateDriverEligibility(driver);

            if (availability.getAvailabilityStatus()
                    == AvailabilityStatus.BUSY) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Driver cannot become available during an active ride"
                );
            }
        }

        // A driver cannot go offline during an active ride.
        if (requestedStatus == AvailabilityStatus.OFFLINE
                && availability.getAvailabilityStatus()
                        == AvailabilityStatus.BUSY) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Driver cannot go offline during an active ride"
            );
        }

        // BUSY status is controlled by Trip Management.
        if (requestedStatus == AvailabilityStatus.BUSY) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Busy status can only be updated by Trip Management"
            );
        }

        availability.setAvailabilityStatus(requestedStatus);
        availability.setLastActiveAt(OffsetDateTime.now());

        DriverAvailability savedAvailability =
                availabilityRepository.save(availability);

        return availabilityMapper.toResponse(savedAvailability);
    }

    // 2. Get driver availability
    public AvailabilityResponse getAvailability(UUID driverId) {

        Driver driver = getDriver(driverId);

        DriverAvailability availability =
                availabilityRepository.findByDriver_Id(driverId)
                        .orElseGet(() -> createOfflineAvailability(driver));

        return availabilityMapper.toResponse(availability);
    }

    // 3. Mark driver as busy (Trip Management integration)
    public AvailabilityResponse markBusy(UUID driverId) {

        Driver driver = getDriver(driverId);

        validateDriverEligibility(driver);

        DriverAvailability availability =
                availabilityRepository.findByDriver_Id(driverId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.CONFLICT,
                                "Driver availability must be initialized first"
                        ));

        if (availability.getAvailabilityStatus()
                != AvailabilityStatus.AVAILABLE) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only available drivers can become busy"
            );
        }

        availability.setAvailabilityStatus(AvailabilityStatus.BUSY);
        availability.setLastActiveAt(OffsetDateTime.now());

        return availabilityMapper.toResponse(
                availabilityRepository.save(availability)
        );
    }

    // 4. Mark driver as available after completing a ride
    public AvailabilityResponse markAvailable(UUID driverId) {

        Driver driver = getDriver(driverId);

        validateDriverEligibility(driver);

        DriverAvailability availability =
                availabilityRepository.findByDriver_Id(driverId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Driver availability record not found"
                        ));

        if (availability.getAvailabilityStatus()
                != AvailabilityStatus.BUSY) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Driver is not currently busy"
            );
        }

        availability.setAvailabilityStatus(
                AvailabilityStatus.AVAILABLE
        );

        availability.setLastActiveAt(OffsetDateTime.now());

        return availabilityMapper.toResponse(
                availabilityRepository.save(availability)
        );
    }

    // 5. Validate driver eligibility
    private void validateDriverEligibility(Driver driver) {

        if (driver.getDriverStatus() != DriverStatus.ACTIVE) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Driver account is not active"
            );
        }

        if (driver.getVerificationStatus()
                != VerificationStatus.APPROVED) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Driver KYC verification is not approved"
            );
        }
    }

    // 6. Retrieve driver
    private Driver getDriver(UUID driverId) {

        if (driverId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Driver ID is required"
            );
        }

        return driverRepository.findById(driverId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found with ID: " + driverId
                ));
    }

    // 7. Get existing availability or create a new one
    private DriverAvailability getOrCreateAvailability(
            Driver driver) {

        return availabilityRepository.findByDriver_Id(driver.getId())
                .orElseGet(() -> createOfflineAvailability(driver));
    }

    // 8. Create default OFFLINE availability
    private DriverAvailability createOfflineAvailability(
            Driver driver) {

        DriverAvailability availability = new DriverAvailability();

        availability.setDriver(driver);
        availability.setAvailabilityStatus(
                AvailabilityStatus.OFFLINE
        );

        return availabilityRepository.save(availability);
    }
}
