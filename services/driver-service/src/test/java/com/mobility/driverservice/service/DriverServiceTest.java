
package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.client.RestClientException;

import com.mobility.driverservice.dto.DriverRegistrationRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.dto.DriverUpdateRequest;
import com.mobility.driverservice.dto.UserProfileLookupResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.exception.DriverAlreadyExistsException;
import com.mobility.driverservice.exception.DuplicateLicenseException;
import com.mobility.driverservice.exception.UserAccountNotActiveException;
import com.mobility.driverservice.exception.UserProfileServiceUnavailableException;
import com.mobility.driverservice.integration.UserProfileClient;
import com.mobility.driverservice.mapper.DriverMapper;
import com.mobility.driverservice.repository.DriverPersonalDetailsRepository;
import com.mobility.driverservice.repository.DriverRepository;

@ExtendWith(MockitoExtension.class)
class DriverServiceTest {

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverPersonalDetailsRepository detailsRepository;

    @Mock
    private DriverMapper driverMapper;

    @Mock
    private UserProfileClient userProfileClient;

    @InjectMocks
    private DriverService driverService;

    private UUID userId;
    private UUID anotherUserId;
    private UUID driverId;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        anotherUserId = UUID.randomUUID();
        driverId = UUID.randomUUID();
    }

    private UserProfileLookupResponse activeUser() {
        return new UserProfileLookupResponse(
                userId,
                "Test Driver",
                "driver@example.com",
                "9876543210",
                "ACTIVE",
                true,
                null,
                null
        );
    }

    private Driver createDriver() {
        Driver driver = new Driver();
        driver.setId(driverId);
        driver.setUserId(userId);
        return driver;
    }

    private DriverResponse createDriverResponse() {
        DriverResponse response = new DriverResponse();
        response.setId(driverId);
        response.setUserId(userId);
        return response;
    }

    private void mockDriverResponse(Driver driver) {
        when(driverMapper.toResponse(driver))
                .thenReturn(createDriverResponse());

        when(detailsRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.empty());
    }

    // ---------------------------------------------------------
    // REGISTRATION TESTS
    // ---------------------------------------------------------

    @Test
    void shouldRegisterDriverWithoutLicense() {

        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        Driver driver = new Driver();
        driver.setId(driverId);

        DriverResponse expectedResponse = createDriverResponse();

        when(userProfileClient.getUserById(userId))
                .thenReturn(activeUser());

        when(driverRepository.existsByUserId(userId))
                .thenReturn(false);

        when(driverMapper.toEntity(request))
                .thenReturn(driver);

        when(driverRepository.save(driver))
                .thenReturn(driver);

        when(driverMapper.toResponse(driver))
                .thenReturn(expectedResponse);

        when(detailsRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.empty());

        DriverResponse result =
                driverService.registerDriver(userId, request);

        assertEquals(driverId, result.getId());
        assertEquals(userId, result.getUserId());
        assertEquals(userId, driver.getUserId());
        assertEquals(null, result.getLicenseNumber());

        verify(driverRepository).save(driver);
    }

    @Test
    void shouldRegisterDriverWithNormalizedLicense() {

        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        request.setLicenseNumber(" ap0120267654321 ");

        Driver driver = new Driver();
        driver.setId(driverId);

        DriverResponse expectedResponse = createDriverResponse();
        expectedResponse.setLicenseNumber("AP0120267654321");

        when(userProfileClient.getUserById(userId))
                .thenReturn(activeUser());

        when(driverRepository.existsByUserId(userId))
                .thenReturn(false);

        when(driverRepository.existsByLicenseNumber(
                "AP0120267654321"))
                .thenReturn(false);

        when(driverMapper.toEntity(request))
                .thenReturn(driver);

        when(driverRepository.save(driver))
                .thenReturn(driver);

        when(driverMapper.toResponse(driver))
                .thenReturn(expectedResponse);

        when(detailsRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.empty());

        DriverResponse result =
                driverService.registerDriver(userId, request);

        assertEquals("AP0120267654321", result.getLicenseNumber());
        assertEquals(userId, driver.getUserId());

        verify(driverRepository).existsByLicenseNumber(
                "AP0120267654321");

        verify(driverRepository).save(driver);
    }

    @Test
    void shouldRejectRegistrationWhenAuthenticatedUserIdIsNull() {

        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        assertThrows(
                IllegalArgumentException.class,
                () -> driverService.registerDriver(null, request)
        );

        verify(userProfileClient, never()).getUserById(any());
        verify(driverRepository, never()).save(any(Driver.class));
    }

    @Test
    void shouldRejectRegistrationWhenDriverAlreadyExists() {

        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        when(userProfileClient.getUserById(userId))
                .thenReturn(activeUser());

        when(driverRepository.existsByUserId(userId))
                .thenReturn(true);

        assertThrows(
                DriverAlreadyExistsException.class,
                () -> driverService.registerDriver(userId, request)
        );

        verify(driverRepository, never()).save(any(Driver.class));
    }

    @Test
    void shouldRejectRegistrationWhenLicenseAlreadyExists() {

        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        request.setLicenseNumber("AP0120267654321");

        when(userProfileClient.getUserById(userId))
                .thenReturn(activeUser());

        when(driverRepository.existsByUserId(userId))
                .thenReturn(false);

        when(driverRepository.existsByLicenseNumber(
                "AP0120267654321"))
                .thenReturn(true);

        assertThrows(
                DuplicateLicenseException.class,
                () -> driverService.registerDriver(userId, request)
        );

        verify(driverRepository, never()).save(any(Driver.class));
    }

    @Test
    void shouldRejectRegistrationForInactiveUser() {

        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        UserProfileLookupResponse inactiveUser =
                new UserProfileLookupResponse(
                        userId,
                        "Test Driver",
                        "driver@example.com",
                        "9876543210",
                        "INACTIVE",
                        false,
                        null,
                        null
                );

        when(userProfileClient.getUserById(userId))
                .thenReturn(inactiveUser);

        assertThrows(
                UserAccountNotActiveException.class,
                () -> driverService.registerDriver(userId, request)
        );

        verify(driverRepository, never()).save(any(Driver.class));
    }

    @Test
    void shouldHandleUserProfileServiceUnavailable() {

        DriverRegistrationRequest request =
                new DriverRegistrationRequest();

        when(userProfileClient.getUserById(userId))
                .thenThrow(new RestClientException(
                        "User Profile Service unavailable"));

        assertThrows(
                UserProfileServiceUnavailableException.class,
                () -> driverService.registerDriver(userId, request)
        );

        verify(driverRepository, never()).save(any(Driver.class));
    }

    // ---------------------------------------------------------
    // GET DRIVER BY ID - OWNERSHIP TESTS
    // ---------------------------------------------------------

    @Test
    void shouldAllowOwnerToGetDriverById() {

        Driver driver = createDriver();

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        mockDriverResponse(driver);

        DriverResponse result =
                driverService.getDriverById(driverId, userId);

        assertEquals(driverId, result.getId());
        assertEquals(userId, result.getUserId());

        verify(driverRepository).findById(driverId);
    }

    @Test
    void shouldRejectAnotherUserGettingDriverById() {

        Driver driver = createDriver();

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        assertThrows(
                AccessDeniedException.class,
                () -> driverService.getDriverById(
                        driverId,
                        anotherUserId
                )
        );

        verify(driverMapper, never()).toResponse(any(Driver.class));
    }

    @Test
    void shouldRejectGettingDriverByIdWithoutAuthenticatedUser() {

        Driver driver = createDriver();

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        assertThrows(
                AccessDeniedException.class,
                () -> driverService.getDriverById(driverId, null)
        );

        verify(driverMapper, never()).toResponse(any(Driver.class));
    }

    // ---------------------------------------------------------
    // GET DRIVER BY USER ID - OWNERSHIP TESTS
    // ---------------------------------------------------------

    @Test
    void shouldAllowUserToGetOwnDriverProfile() {

        Driver driver = createDriver();

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        mockDriverResponse(driver);

        DriverResponse result =
                driverService.getDriverByUserId(userId, userId);

        assertEquals(driverId, result.getId());
        assertEquals(userId, result.getUserId());

        verify(driverRepository).findByUserId(userId);
    }

    @Test
    void shouldRejectUserGettingAnotherUsersDriverProfile() {

        assertThrows(
                AccessDeniedException.class,
                () -> driverService.getDriverByUserId(
                        anotherUserId,
                        userId
                )
        );

        verify(driverRepository, never()).findByUserId(any());
        verify(driverMapper, never()).toResponse(any(Driver.class));
    }

    // ---------------------------------------------------------
    // UPDATE DRIVER - OWNERSHIP TESTS
    // ---------------------------------------------------------

    @Test
    void shouldAllowOwnerToUpdateDriverProfile() {

        Driver driver = createDriver();

        DriverUpdateRequest request =
                new DriverUpdateRequest();

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.save(driver))
                .thenReturn(driver);

        mockDriverResponse(driver);

        DriverResponse result =
                driverService.updateDriver(
                        driverId,
                        userId,
                        request
                );

        assertEquals(driverId, result.getId());
        assertEquals(userId, result.getUserId());

        verify(driverMapper).updateEntity(driver, request);
        verify(driverRepository).save(driver);
    }


    @Test
    void shouldRejectUpdatingDriverWithAnotherDriversLicenseNumber() {

        Driver driver = createDriver();

        DriverUpdateRequest request = new DriverUpdateRequest();
        request.setLicenseNumber(" ap0120267654321 ");

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.existsByLicenseNumberAndIdNot(
                "AP0120267654321", driverId))
                .thenReturn(true);

        assertThrows(
                DuplicateLicenseException.class,
                () -> driverService.updateDriver(driverId, userId, request)
        );

        verify(driverRepository).existsByLicenseNumberAndIdNot(
                "AP0120267654321", driverId);

        verify(driverMapper, never()).updateEntity(
                any(Driver.class), any(DriverUpdateRequest.class));

        verify(driverRepository, never()).save(any(Driver.class));
    }


    @Test
    void shouldAllowOwnerToUpdateLicenseWithNormalizedValue() {

        Driver driver = createDriver();

        DriverUpdateRequest request = new DriverUpdateRequest();
        request.setLicenseNumber(" ap0120267654321 ");

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.existsByLicenseNumberAndIdNot(
                "AP0120267654321", driverId))
                .thenReturn(false);

        when(driverRepository.save(driver)).thenReturn(driver);

        mockDriverResponse(driver);

        DriverResponse result =
                driverService.updateDriver(driverId, userId, request);

        assertEquals(driverId, result.getId());
        assertEquals("AP0120267654321", request.getLicenseNumber());

        verify(driverRepository).existsByLicenseNumberAndIdNot(
                "AP0120267654321", driverId);
        verify(driverMapper).updateEntity(driver, request);
        verify(driverRepository).save(driver);
    }

    @Test
    void shouldRejectAnotherUserUpdatingDriverProfile() {

        Driver driver = createDriver();

        DriverUpdateRequest request =
                new DriverUpdateRequest();

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        assertThrows(
                AccessDeniedException.class,
                () -> driverService.updateDriver(
                        driverId,
                        anotherUserId,
                        request
                )
        );

        verify(driverMapper, never()).updateEntity(
                any(Driver.class),
                any(DriverUpdateRequest.class)
        );

        verify(driverRepository, never()).save(any(Driver.class));
    }

    @Test
    void shouldRejectUpdatingDriverWithoutAuthenticatedUser() {

        Driver driver = createDriver();

        DriverUpdateRequest request =
                new DriverUpdateRequest();

        when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));

        assertThrows(
                AccessDeniedException.class,
                () -> driverService.updateDriver(
                        driverId,
                        null,
                        request
                )
        );

        verify(driverMapper, never()).updateEntity(
                any(Driver.class),
                any(DriverUpdateRequest.class)
        );

        verify(driverRepository, never()).save(any(Driver.class));
    }
}
