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
import com.mobility.driverservice.enums.ConnectivityStatus;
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

    /**
     * Updates the authenticated driver's online preference.
     *
     * Availability remains BUSY while an active ride is in progress,
     * even when the driver changes their online preference to false.
     */
    public AvailabilityResponse updateAvailability(
            UUID driverId,
            AvailabilityRequest request) {

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Availability request is required");
        }

        if (driverId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Driver ID is required");
        }

        AvailabilityStatus requestedStatus =
                request.getAvailabilityStatus();

        if (requestedStatus == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Availability status is required");
        }

        if (requestedStatus == AvailabilityStatus.BUSY) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Busy status can only be updated by Trip Management");
        }

        Driver driver = getDriverForUpdate(driverId);
        DriverAvailability availability =
                getOrCreateAvailability(driver);

        if (requestedStatus == AvailabilityStatus.AVAILABLE) {
            validateDriverEligibility(driver);

            if (availability.getAvailabilityStatus()
                    == AvailabilityStatus.BUSY) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Driver cannot become available during an active ride");
            }
        }

        // Persist the driver's preference independently of ride state.
        availability.setOnlinePreference(
                requestedStatus == AvailabilityStatus.AVAILABLE);

        // Never interrupt an active ride by changing BUSY.
        if (availability.getAvailabilityStatus()
                != AvailabilityStatus.BUSY) {

            availability.setAvailabilityStatus(
                    requestedStatus == AvailabilityStatus.AVAILABLE
                            ? AvailabilityStatus.AVAILABLE
                            : AvailabilityStatus.OFFLINE);
        }

        availability.setLastActiveAt(OffsetDateTime.now());

        return availabilityMapper.toResponse(
                availabilityRepository.save(availability));
    }

    /**
     * Records a successful heartbeat from the authenticated driver app.
     * Connectivity is updated independently of availability.
     */
    public AvailabilityResponse recordHeartbeat(UUID driverId) {

        Driver driver = getDriverForUpdate(driverId);

        DriverAvailability availability =
                getOrCreateAvailability(driver);

        OffsetDateTime now = OffsetDateTime.now();

        availability.setConnectivityStatus(
                ConnectivityStatus.CONNECTED);
        availability.setLastHeartbeatAt(now);
        availability.setLastActiveAt(now);

        return availabilityMapper.toResponse(
                availabilityRepository.save(availability));
    }

    /**
     * Marks connectivity as disconnected.
     * This operation does not change OFFLINE, AVAILABLE or BUSY.
     */
    public AvailabilityResponse markDisconnected(UUID driverId) {

        getDriverForUpdate(driverId);

        DriverAvailability availability =
                availabilityRepository.findByDriver_Id(driverId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Driver availability record not found"));

        availability.setConnectivityStatus(
                ConnectivityStatus.DISCONNECTED);

        return availabilityMapper.toResponse(
                availabilityRepository.save(availability));
    }

    /**
     * Retrieves availability without creating database records.
     */
    @Transactional(readOnly = true)
    public AvailabilityResponse getAvailability(UUID driverId) {

        getDriver(driverId);

        return availabilityRepository.findByDriver_Id(driverId)
                .map(availabilityMapper::toResponse)
                .orElseGet(() -> {
                    AvailabilityResponse response =
                            new AvailabilityResponse();

                    response.setDriverId(driverId);
                    response.setAvailabilityStatus(
                            AvailabilityStatus.OFFLINE);

                    return response;
                });
    }

    /**
     * Trusted backend transition after ride acceptance.
     * Trip Management integration will invoke this through
     * a secured internal event or service integration.
     */
    public AvailabilityResponse markBusy(UUID driverId) {

        Driver driver = getDriverForUpdate(driverId);
        validateDriverEligibility(driver);

        DriverAvailability availability =
                availabilityRepository.findByDriver_Id(driverId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.CONFLICT,
                                "Driver availability must be initialized first"));

        if (availability.getAvailabilityStatus()
                != AvailabilityStatus.AVAILABLE) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only available drivers can become busy");
        }

        availability.setAvailabilityStatus(AvailabilityStatus.BUSY);
        availability.setLastActiveAt(OffsetDateTime.now());

        return availabilityMapper.toResponse(
                availabilityRepository.save(availability));
    }

    /**
     * Recalculates availability after Trip Management confirms
     * that no active rides remain.
     *
     * Online preference is respected. Connectivity is deliberately
     * separate and is used for dispatch eligibility.
     */
    public AvailabilityResponse markAvailable(UUID driverId) {

        Driver driver = getDriverForUpdate(driverId);

        DriverAvailability availability =
                availabilityRepository.findByDriver_Id(driverId)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Driver availability record not found"));

        if (availability.getAvailabilityStatus()
                != AvailabilityStatus.BUSY) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Driver is not currently busy");
        }

        if (availability.isOnlinePreference()
                && isDriverEligible(driver)) {
            availability.setAvailabilityStatus(
                    AvailabilityStatus.AVAILABLE);
        } else {
            availability.setAvailabilityStatus(
                    AvailabilityStatus.OFFLINE);
        }

        availability.setLastActiveAt(OffsetDateTime.now());

        return availabilityMapper.toResponse(
                availabilityRepository.save(availability));
    }

    private void validateDriverEligibility(Driver driver) {

        if (!isDriverEligible(driver)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Driver account or KYC status does not permit availability");
        }
    }

    private boolean isDriverEligible(Driver driver) {

        return driver.getDriverStatus() == DriverStatus.ACTIVE
                && driver.getVerificationStatus()
                        == VerificationStatus.APPROVED
                && driver.isTrainingCompleted();
    }

    private Driver getDriver(UUID driverId) {

        if (driverId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Driver ID is required");
        }

        return driverRepository.findById(driverId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found with ID: " + driverId));
    }

    private Driver getDriverForUpdate(UUID driverId) {

        if (driverId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Driver ID is required");
        }

        return driverRepository.findByIdForUpdate(driverId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found with ID: " + driverId));
    }

    private DriverAvailability getOrCreateAvailability(
            Driver driver) {

        return availabilityRepository.findByDriver_Id(driver.getId())
                .orElseGet(() -> createOfflineAvailability(driver));
    }

    private DriverAvailability createOfflineAvailability(
            Driver driver) {

        DriverAvailability availability = new DriverAvailability();

        availability.setDriver(driver);
        availability.setAvailabilityStatus(
                AvailabilityStatus.OFFLINE);
        availability.setOnlinePreference(false);
        availability.setConnectivityStatus(
                ConnectivityStatus.DISCONNECTED);

        return availabilityRepository.save(availability);
    }
}
