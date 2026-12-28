package com.mobility.driverservice.service;

import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverPersonalDetailsRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverPersonalDetails;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.mapper.DriverMapper;
import com.mobility.driverservice.repository.DriverPersonalDetailsRepository;
import com.mobility.driverservice.repository.DriverRepository;

@Service
@Transactional
public class DriverProfileDetailsService {

    private final DriverRepository driverRepository;
    private final DriverPersonalDetailsRepository detailsRepository;
    private final DriverMapper driverMapper;

    public DriverProfileDetailsService(
            DriverRepository driverRepository,
            DriverPersonalDetailsRepository detailsRepository,
            DriverMapper driverMapper) {

        this.driverRepository = driverRepository;
        this.detailsRepository = detailsRepository;
        this.driverMapper = driverMapper;
    }

    /**
     * Updates the authenticated driver's personal profile details.
     *
     * The driver row is locked before reading or creating the
     * personal-details record. This serializes concurrent updates
     * for the same driver, including simultaneous first-time updates.
     */
    public DriverResponse updatePersonalDetails(
            UUID userId,
            DriverPersonalDetailsRequest request) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User ID is required"
            );
        }

        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Profile update request is required"
            );
        }

        if (request.getAvatarUri() == null
                && request.getGender() == null
                && request.getEmergencyContactPhone() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "At least one personal detail must be provided"
            );
        }

        Driver existingDriver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found for user ID: " + userId
                ));

        Driver driver = driverRepository
                .findByIdForUpdate(existingDriver.getId())
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found for user ID: " + userId
                ));

        DriverPersonalDetails details =
                detailsRepository.findByDriver_Id(driver.getId())
                        .orElseGet(() -> {
                            DriverPersonalDetails newDetails =
                                    new DriverPersonalDetails();

                            newDetails.setDriver(driver);

                            return newDetails;
                        });

        if (request.getAvatarUri() != null) {

            String avatarUri = request.getAvatarUri().trim();

            if (avatarUri.isEmpty()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Avatar URI cannot be empty"
                );
            }

            details.setAvatarUri(avatarUri);
        }

        if (request.getGender() != null) {

            details.setGender(
                    request.getGender().trim().toLowerCase(Locale.ROOT)
            );
        }

        if (request.getEmergencyContactPhone() != null) {

            details.setEmergencyContactPhone(
                    request.getEmergencyContactPhone().trim()
            );
        }

        DriverPersonalDetails saved =
                detailsRepository.save(details);

        DriverResponse response = driverMapper.toResponse(driver);

        response.setAvatarUri(saved.getAvatarUri());
        response.setGender(saved.getGender());
        response.setEmergencyContactPhone(
                saved.getEmergencyContactPhone()
        );

        return response;
    }
}
