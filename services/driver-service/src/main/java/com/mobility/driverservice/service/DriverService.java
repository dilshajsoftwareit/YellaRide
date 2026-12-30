
package com.mobility.driverservice.service;

import java.util.Locale;
import java.util.UUID;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;

import com.mobility.driverservice.dto.DriverRegistrationRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.dto.DriverUpdateRequest;
import com.mobility.driverservice.dto.UserProfileLookupResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverPersonalDetails;
import com.mobility.driverservice.exception.DriverAlreadyExistsException;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.exception.DuplicateLicenseException;
import com.mobility.driverservice.exception.UserAccountNotActiveException;
import com.mobility.driverservice.exception.UserAccountNotFoundException;
import com.mobility.driverservice.exception.UserProfileServiceUnavailableException;
import com.mobility.driverservice.integration.UserProfileClient;
import com.mobility.driverservice.mapper.DriverMapper;
import com.mobility.driverservice.repository.DriverPersonalDetailsRepository;
import com.mobility.driverservice.repository.DriverRepository;

@Service
@Transactional
public class DriverService {

    private final DriverRepository driverRepository;
    private final DriverPersonalDetailsRepository detailsRepository;
    private final DriverMapper driverMapper;
    private final UserProfileClient userProfileClient;

    public DriverService(
            DriverRepository driverRepository,
            DriverPersonalDetailsRepository detailsRepository,
            DriverMapper driverMapper,
            UserProfileClient userProfileClient) {

        this.driverRepository = driverRepository;
        this.detailsRepository = detailsRepository;
        this.driverMapper = driverMapper;
        this.userProfileClient = userProfileClient;
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public DriverResponse registerDriver(
            UUID authenticatedUserId,
            DriverRegistrationRequest request) {

        if (authenticatedUserId == null) {
            throw new IllegalArgumentException(
                    "Authenticated user ID is required");
        }

        if (request == null) {
            throw new IllegalArgumentException(
                    "Driver registration request is required");
        }

        validateUserAccount(authenticatedUserId);

        if (driverRepository.existsByUserId(authenticatedUserId)) {
            throw new DriverAlreadyExistsException(
                    "A driver profile already exists for this user");
        }

        String licenseNumber = normalizeLicenseNumber(
                request.getLicenseNumber());

        if (licenseNumber != null
                && driverRepository.existsByLicenseNumber(licenseNumber)) {

            throw new DuplicateLicenseException(
                    "This driving licence number is already registered");
        }

        Driver driver = driverMapper.toEntity(request);

        // Identity always comes from the authenticated JWT subject.
        driver.setUserId(authenticatedUserId);
        driver.setLicenseNumber(licenseNumber);

        Driver savedDriver = driverRepository.save(driver);

        return buildDriverResponse(savedDriver);
    }

    private void validateUserAccount(UUID userId) {

        UserProfileLookupResponse user;

        try {
            user = userProfileClient.getUserById(userId);

        } catch (HttpClientErrorException.NotFound ex) {

            throw new UserAccountNotFoundException(
                    "No user account exists for ID: " + userId);

        } catch (RestClientException ex) {

            throw new UserProfileServiceUnavailableException(
                    "Unable to verify user account. Please try again later.",
                    ex);
        }

        if (user == null) {
            throw new UserAccountNotFoundException(
                    "User Profile Service returned an empty user response");
        }

        if (user.accountStatus() == null
                || !"ACTIVE".equalsIgnoreCase(user.accountStatus())) {

            throw new UserAccountNotActiveException(
                    "Driver registration is not allowed for an inactive user account");
        }
    }

    private String normalizeLicenseNumber(String licenseNumber) {

        if (licenseNumber == null || licenseNumber.isBlank()) {
            return null;
        }

        return licenseNumber.trim().toUpperCase(Locale.ROOT);
    }

    @Transactional(readOnly = true)
    public DriverResponse getDriverById(
            UUID driverId,
            UUID authenticatedUserId) {

        Driver driver = findDriverById(driverId);

        verifyOwnership(driver, authenticatedUserId);

        return buildDriverResponse(driver);
    }

    @Transactional(readOnly = true)
    public DriverResponse getDriverByUserId(
            UUID requestedUserId,
            UUID authenticatedUserId) {

        verifyAuthenticatedIdentity(authenticatedUserId);

        if (!authenticatedUserId.equals(requestedUserId)) {
            throw new AccessDeniedException(
                    "You are not allowed to access another user's driver profile");
        }

        Driver driver = driverRepository.findByUserId(requestedUserId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found for user ID: " + requestedUserId));

        return buildDriverResponse(driver);
    }

    public DriverResponse updateDriver(
            UUID driverId,
            UUID authenticatedUserId,
            DriverUpdateRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Driver update request is required");
        }

        Driver driver = findDriverById(driverId);

        verifyOwnership(driver, authenticatedUserId);

        if (request.getLicenseNumber() != null
                && !request.getLicenseNumber().isBlank()) {

            String licenseNumber = normalizeLicenseNumber(
                    request.getLicenseNumber());

            boolean licenseUsedByAnotherDriver =
                    driverRepository.existsByLicenseNumberAndIdNot(
                            licenseNumber,
                            driverId);

            if (licenseUsedByAnotherDriver) {
                throw new DuplicateLicenseException(
                        "This driving licence number is already registered");
            }

            request.setLicenseNumber(licenseNumber);
        }

        driverMapper.updateEntity(driver, request);

        Driver updatedDriver = driverRepository.save(driver);

        return buildDriverResponse(updatedDriver);
    }

    private Driver findDriverById(UUID driverId) {

        return driverRepository.findById(driverId)
                .orElseThrow(() -> new DriverNotFoundException(
                        "Driver not found with ID: " + driverId));
    }

    private void verifyOwnership(
            Driver driver,
            UUID authenticatedUserId) {

        verifyAuthenticatedIdentity(authenticatedUserId);

        if (driver.getUserId() == null
                || !driver.getUserId().equals(authenticatedUserId)) {

            throw new AccessDeniedException(
                    "You are not allowed to access or modify this driver profile");
        }
    }

    private void verifyAuthenticatedIdentity(UUID authenticatedUserId) {

        if (authenticatedUserId == null) {
            throw new AccessDeniedException(
                    "Authenticated user identity is required");
        }
    }

    private DriverResponse buildDriverResponse(Driver driver) {

        DriverResponse response = driverMapper.toResponse(driver);

        detailsRepository.findByDriver_Id(driver.getId())
                .ifPresent(details ->
                        mapPersonalDetails(response, details));

        return response;
    }

    private void mapPersonalDetails(
            DriverResponse response,
            DriverPersonalDetails details) {

        response.setAvatarUri(details.getAvatarUri());
        response.setGender(details.getGender());
        response.setEmergencyContactPhone(
                details.getEmergencyContactPhone());
    }
}
