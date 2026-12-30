
package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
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

@ExtendWith(MockitoExtension.class)
class DriverAvailabilityServiceTest {

    @Mock
    private DriverAvailabilityRepository availabilityRepository;

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverAvailabilityMapper availabilityMapper;

    @InjectMocks
    private DriverAvailabilityService availabilityService;

    private UUID driverId;
    private Driver driver;
    private DriverAvailability availability;
    private AvailabilityResponse response;

    @BeforeEach
    void setUp() {
        driverId = UUID.randomUUID();

        driver = new Driver();
        driver.setId(driverId);
        driver.setUserId(UUID.randomUUID());
        driver.setDriverStatus(DriverStatus.ACTIVE);
        driver.setVerificationStatus(VerificationStatus.APPROVED);
        driver.setTrainingCompleted(true);

        availability = new DriverAvailability();
        availability.setDriver(driver);
        availability.setAvailabilityStatus(AvailabilityStatus.OFFLINE);

        response = new AvailabilityResponse();
        response.setDriverId(driverId);
        response.setAvailabilityStatus(AvailabilityStatus.OFFLINE);
    }

    private AvailabilityRequest request(AvailabilityStatus status) {
        AvailabilityRequest request = new AvailabilityRequest();
        request.setAvailabilityStatus(status);
        return request;
    }

    private void initializeDriver() {
        lenient().when(driverRepository.findById(driverId))
                .thenReturn(Optional.of(driver));
        lenient().when(driverRepository.findByIdForUpdate(driverId))
                .thenReturn(Optional.of(driver));
    }

    private void initializeAvailability(AvailabilityStatus status) {
        availability.setAvailabilityStatus(status);

        when(availabilityRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.of(availability));
    }

    // UPDATE AVAILABILITY

    @Test
    void shouldRejectNullAvailabilityRequest() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(driverId, null)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verifyNoInteractions(
                driverRepository,
                availabilityRepository,
                availabilityMapper
        );
    }

    @Test
    void shouldRejectNullDriverId() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        null, request(AvailabilityStatus.OFFLINE))
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(availabilityRepository);
    }

    @Test
    void shouldRejectUpdateWhenDriverDoesNotExist() {
        when(driverRepository.findByIdForUpdate(driverId))
                .thenReturn(Optional.empty());

        assertThrows(
                DriverNotFoundException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.OFFLINE))
        );

        verifyNoInteractions(availabilityRepository);
    }

    @Test
    void shouldRejectNullAvailabilityStatus() {
        initializeDriver();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(null))
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(availabilityRepository);
    }

    @Test
    void shouldAllowActiveApprovedDriverToBecomeAvailable() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.OFFLINE);

        when(availabilityRepository.save(availability))
                .thenReturn(availability);

        response.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

        when(availabilityMapper.toResponse(availability))
                .thenReturn(response);

        AvailabilityResponse result =
                availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.AVAILABLE));

        assertEquals(
                AvailabilityStatus.AVAILABLE,
                availability.getAvailabilityStatus()
        );

        assertNotNull(availability.getLastActiveAt());
        assertSame(response, result);

        verify(availabilityRepository).save(availability);
    }

    @Test
    void shouldCreateAvailabilityWhenDriverGoesOfflineWithoutRecord() {
        initializeDriver();

        when(availabilityRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.empty());

        when(availabilityRepository.save(any(DriverAvailability.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        when(availabilityMapper.toResponse(any(DriverAvailability.class)))
                .thenReturn(response);

        AvailabilityResponse result =
                availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.OFFLINE));

        assertNotNull(result);

        ArgumentCaptor<DriverAvailability> captor =
                ArgumentCaptor.forClass(DriverAvailability.class);

        verify(availabilityRepository, times(2))
                .save(captor.capture());

        DriverAvailability savedAvailability = captor.getValue();

        assertEquals(
                AvailabilityStatus.OFFLINE,
                savedAvailability.getAvailabilityStatus()
        );

        assertSame(driver, savedAvailability.getDriver());
    }

    @Test
    void shouldRejectInactiveDriverBecomingAvailable() {
        initializeDriver();
        driver.setDriverStatus(DriverStatus.INACTIVE);
        initializeAvailability(AvailabilityStatus.OFFLINE);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.AVAILABLE))
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(availabilityRepository, never()).save(availability);
    }

    @Test
    void shouldRejectSuspendedDriverBecomingAvailable() {
        initializeDriver();
        driver.setDriverStatus(DriverStatus.SUSPENDED);
        initializeAvailability(AvailabilityStatus.OFFLINE);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.AVAILABLE))
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(availabilityRepository, never()).save(availability);
    }

    @Test
    void shouldRejectDriverWithUnapprovedKycBecomingAvailable() {
        initializeDriver();
        driver.setVerificationStatus(VerificationStatus.PENDING);
        initializeAvailability(AvailabilityStatus.OFFLINE);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.AVAILABLE))
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(availabilityRepository, never()).save(availability);
    }

    @Test
    void shouldRejectDriverWithIncompleteTrainingBecomingAvailable() {
        initializeDriver();
        driver.setTrainingCompleted(false);
        initializeAvailability(AvailabilityStatus.OFFLINE);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.AVAILABLE))
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(availabilityRepository, never()).save(availability);
    }

    @Test
    void shouldPreserveBusyStatusWhenDriverGoesOfflineDuringActiveRide() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.BUSY);
        availability.setOnlinePreference(true);

        when(availabilityRepository.save(availability))
                .thenReturn(availability);
        when(availabilityMapper.toResponse(availability))
                .thenReturn(response);

        AvailabilityResponse result =
                availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.OFFLINE));

        assertEquals(AvailabilityStatus.BUSY,
                availability.getAvailabilityStatus());
        assertFalse(availability.isOnlinePreference());
        assertNotNull(availability.getLastActiveAt());
        assertSame(response, result);
        verify(availabilityRepository).save(availability);
    }

    @Test
    void shouldRejectDriverBecomingAvailableDuringActiveRide() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.BUSY);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.AVAILABLE))
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(availabilityRepository, never()).save(availability);
    }

    @Test
    void shouldNotAllowDriverToSetBusyStatusDirectly() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.updateAvailability(
                        driverId, request(AvailabilityStatus.BUSY))
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verifyNoInteractions(
                driverRepository,
                availabilityRepository,
                availabilityMapper);
    }

    // GET AVAILABILITY

    @Test
    void shouldReturnExistingAvailability() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.AVAILABLE);

        response.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

        when(availabilityMapper.toResponse(availability))
                .thenReturn(response);

        AvailabilityResponse result =
                availabilityService.getAvailability(driverId);

        assertSame(response, result);

        verify(availabilityRepository).findByDriver_Id(driverId);

        verify(availabilityRepository, never())
                .save(any(DriverAvailability.class));
    }

    @Test
    void shouldReturnOfflineWhenAvailabilityRecordDoesNotExist() {
        initializeDriver();

        when(availabilityRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.empty());

        AvailabilityResponse result =
                availabilityService.getAvailability(driverId);

        assertNotNull(result);
        assertEquals(driverId, result.getDriverId());
        assertEquals(
                AvailabilityStatus.OFFLINE,
                result.getAvailabilityStatus()
        );

        verify(availabilityRepository).findByDriver_Id(driverId);
        verify(availabilityRepository, never())
                .save(any(DriverAvailability.class));
        verifyNoInteractions(availabilityMapper);
    }

    // TRIP MANAGEMENT - MARK BUSY

    @Test
    void shouldMarkAvailableDriverAsBusy() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.AVAILABLE);

        when(availabilityRepository.save(availability))
                .thenReturn(availability);

        response.setAvailabilityStatus(AvailabilityStatus.BUSY);

        when(availabilityMapper.toResponse(availability))
                .thenReturn(response);

        AvailabilityResponse result =
                availabilityService.markBusy(driverId);

        assertEquals(
                AvailabilityStatus.BUSY,
                availability.getAvailabilityStatus()
        );

        assertNotNull(availability.getLastActiveAt());
        assertSame(response, result);

        verify(availabilityRepository).save(availability);
    }

    @Test
    void shouldRejectMarkBusyWhenAvailabilityIsNotInitialized() {
        initializeDriver();

        when(availabilityRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.markBusy(driverId)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        verify(availabilityRepository, never())
                .save(any(DriverAvailability.class));
    }

    @Test
    void shouldRejectMarkBusyWhenDriverIsNotAvailable() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.OFFLINE);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.markBusy(driverId)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(availabilityRepository, never()).save(availability);
    }

    @Test
    void shouldRejectMarkBusyWhenDriverIsNotEligible() {
        initializeDriver();
        driver.setDriverStatus(DriverStatus.INACTIVE);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.markBusy(driverId)
        );

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());

        verify(availabilityRepository, never())
                .findByDriver_Id(driverId);

        verify(availabilityRepository, never())
                .save(any(DriverAvailability.class));
    }

    // TRIP MANAGEMENT - MARK AVAILABLE

    @Test
    void shouldMarkBusyDriverAsAvailableAfterRide() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.BUSY);
        availability.setOnlinePreference(true);

        when(availabilityRepository.save(availability))
                .thenReturn(availability);

        response.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

        when(availabilityMapper.toResponse(availability))
                .thenReturn(response);

        AvailabilityResponse result =
                availabilityService.markAvailable(driverId);

        assertEquals(
                AvailabilityStatus.AVAILABLE,
                availability.getAvailabilityStatus()
        );

        assertNotNull(availability.getLastActiveAt());
        assertSame(response, result);

        verify(availabilityRepository).save(availability);
    }

    @Test
    void shouldReturnNotFoundWhenMarkAvailableRecordDoesNotExist() {
        initializeDriver();

        when(availabilityRepository.findByDriver_Id(driverId))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.markAvailable(driverId)
        );

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

        verify(availabilityRepository, never())
                .save(any(DriverAvailability.class));
    }

    @Test
    void shouldRejectMarkAvailableWhenDriverIsNotBusy() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.OFFLINE);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> availabilityService.markAvailable(driverId)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(availabilityRepository, never()).save(availability);
    }

    @Test
    void shouldMarkBusyDriverOfflineWhenDriverBecomesIneligibleBeforeRideCompletion() {
        initializeDriver();
        initializeAvailability(AvailabilityStatus.BUSY);
        availability.setOnlinePreference(true);
        driver.setVerificationStatus(VerificationStatus.REJECTED);

        when(availabilityRepository.save(availability))
                .thenReturn(availability);
        when(availabilityMapper.toResponse(availability))
                .thenReturn(response);

        AvailabilityResponse result =
                availabilityService.markAvailable(driverId);

        assertEquals(
                AvailabilityStatus.OFFLINE,
                availability.getAvailabilityStatus());
        assertNotNull(availability.getLastActiveAt());
        assertSame(response, result);

        verify(availabilityRepository).save(availability);
    }
}
