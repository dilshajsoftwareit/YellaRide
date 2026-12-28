package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverPersonalDetailsRequest;
import com.mobility.driverservice.dto.DriverResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverPersonalDetails;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.exception.DriverNotFoundException;
import com.mobility.driverservice.mapper.DriverMapper;
import com.mobility.driverservice.repository.DriverPersonalDetailsRepository;
import com.mobility.driverservice.repository.DriverRepository;

@ExtendWith(MockitoExtension.class)
class DriverProfileDetailsServiceTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    private static final UUID DRIVER_ID =
            UUID.fromString("22222222-2222-2222-2222-222222222222");

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverPersonalDetailsRepository detailsRepository;

    private DriverProfileDetailsService profileDetailsService;

    private Driver driver;

    @BeforeEach
    void setUp() {
        profileDetailsService = new DriverProfileDetailsService(
                driverRepository,
                detailsRepository,
                new DriverMapper()
        );

        driver = new Driver();
        driver.setId(DRIVER_ID);
        driver.setUserId(USER_ID);
        driver.setLicenseNumber("AP0120230001234");
        driver.setDriverStatus(DriverStatus.INACTIVE);
        driver.setVerificationStatus(VerificationStatus.PENDING);
    }

    @Test
    void shouldRejectNullUserId() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> profileDetailsService.updatePersonalDetails(
                        null,
                        requestWithAvatar("https://example.com/avatar.png")
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(driverRepository, detailsRepository);
    }

    @Test
    void shouldRejectNullRequest() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> profileDetailsService.updatePersonalDetails(
                        USER_ID,
                        null
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(driverRepository, detailsRepository);
    }

    @Test
    void shouldRejectRequestWithoutAnyPersonalDetails() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> profileDetailsService.updatePersonalDetails(
                        USER_ID,
                        new DriverPersonalDetailsRequest()
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(driverRepository, detailsRepository);
    }

    @Test
    void shouldThrowWhenDriverDoesNotExistForUser() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> profileDetailsService.updatePersonalDetails(
                        USER_ID,
                        requestWithAvatar("https://example.com/avatar.png")
                )
        );

        verify(driverRepository).findByUserId(USER_ID);
    }

    @Test
    void shouldThrowWhenLockedDriverLookupFails() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));

        when(driverRepository.findByIdForUpdate(DRIVER_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> profileDetailsService.updatePersonalDetails(
                        USER_ID,
                        requestWithAvatar("https://example.com/avatar.png")
                )
        );

        verify(driverRepository).findByIdForUpdate(DRIVER_ID);
    }

    @Test
    void shouldRejectBlankAvatarUri() {
        mockDriverLookups();

        when(detailsRepository.findByDriver_Id(DRIVER_ID))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> profileDetailsService.updatePersonalDetails(
                        USER_ID,
                        requestWithAvatar("   ")
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void shouldCreatePersonalDetailsAndNormalizeProvidedValues() {
        mockDriverLookups();

        when(detailsRepository.findByDriver_Id(DRIVER_ID))
                .thenReturn(Optional.empty());

        when(detailsRepository.save(any(DriverPersonalDetails.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverPersonalDetailsRequest request =
                new DriverPersonalDetailsRequest();

        request.setAvatarUri("  https://example.com/avatar.png  ");
        request.setGender(" FEMALE ");
        request.setEmergencyContactPhone(" 9876543210 ");

        DriverResponse response =
                profileDetailsService.updatePersonalDetails(USER_ID, request);

        ArgumentCaptor<DriverPersonalDetails> captor =
                ArgumentCaptor.forClass(DriverPersonalDetails.class);

        verify(detailsRepository).save(captor.capture());

        DriverPersonalDetails saved = captor.getValue();

        assertNotNull(saved);
        assertEquals(driver, saved.getDriver());
        assertEquals(
                "https://example.com/avatar.png",
                saved.getAvatarUri()
        );
        assertEquals("female", saved.getGender());
        assertEquals("9876543210", saved.getEmergencyContactPhone());

        assertEquals(DRIVER_ID, response.getId());
        assertEquals(USER_ID, response.getUserId());
        assertEquals("AP0120230001234", response.getLicenseNumber());
        assertEquals(DriverStatus.INACTIVE, response.getDriverStatus());
        assertEquals(
                VerificationStatus.PENDING,
                response.getVerificationStatus()
        );

        assertEquals(
                "https://example.com/avatar.png",
                response.getAvatarUri()
        );
        assertEquals("female", response.getGender());
        assertEquals("9876543210", response.getEmergencyContactPhone());
    }

    @Test
    void shouldUpdateExistingPersonalDetailsWithoutOverwritingUnprovidedFields() {
        mockDriverLookups();

        DriverPersonalDetails existingDetails =
                new DriverPersonalDetails();

        existingDetails.setDriver(driver);
        existingDetails.setAvatarUri("https://example.com/old.png");
        existingDetails.setGender("male");
        existingDetails.setEmergencyContactPhone("9876543210");

        when(detailsRepository.findByDriver_Id(DRIVER_ID))
                .thenReturn(Optional.of(existingDetails));

        when(detailsRepository.save(any(DriverPersonalDetails.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverPersonalDetailsRequest request =
                requestWithAvatar("  https://example.com/new.png  ");

        DriverResponse response =
                profileDetailsService.updatePersonalDetails(USER_ID, request);

        assertEquals(
                "https://example.com/new.png",
                existingDetails.getAvatarUri()
        );
        assertEquals("male", existingDetails.getGender());
        assertEquals("9876543210", existingDetails.getEmergencyContactPhone());

        assertEquals(
                "https://example.com/new.png",
                response.getAvatarUri()
        );
        assertEquals("male", response.getGender());
        assertEquals("9876543210", response.getEmergencyContactPhone());

        verify(detailsRepository).save(existingDetails);
    }

    @Test
    void shouldNormalizeGenderWhenOnlyGenderIsProvided() {
        mockDriverLookups();

        DriverPersonalDetails existingDetails =
                new DriverPersonalDetails();

        existingDetails.setDriver(driver);

        when(detailsRepository.findByDriver_Id(DRIVER_ID))
                .thenReturn(Optional.of(existingDetails));

        when(detailsRepository.save(any(DriverPersonalDetails.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        DriverPersonalDetailsRequest request =
                new DriverPersonalDetailsRequest();

        request.setGender(" OTHER ");

        DriverResponse response =
                profileDetailsService.updatePersonalDetails(USER_ID, request);

        assertEquals("other", existingDetails.getGender());
        assertEquals("other", response.getGender());
        assertEquals(null, response.getAvatarUri());
        assertEquals(null, response.getEmergencyContactPhone());
    }

    private void mockDriverLookups() {
        when(driverRepository.findByUserId(USER_ID))
                .thenReturn(Optional.of(driver));

        when(driverRepository.findByIdForUpdate(DRIVER_ID))
                .thenReturn(Optional.of(driver));
    }

    private DriverPersonalDetailsRequest requestWithAvatar(String avatarUri) {
        DriverPersonalDetailsRequest request =
                new DriverPersonalDetailsRequest();

        request.setAvatarUri(avatarUri);

        return request;
    }
}
