
package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.repository.DriverRepository;

@ExtendWith(MockitoExtension.class)
class DriverTrainingServiceTest {

    @Mock
    private DriverRepository driverRepository;

    @InjectMocks
    private DriverTrainingService driverTrainingService;

    private UUID userId;
    private Driver driver;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();

        driver = new Driver();
        driver.setUserId(userId);
        driver.setDriverStatus(DriverStatus.INACTIVE);
        driver.setVerificationStatus(VerificationStatus.PENDING);
        driver.setTrainingCompleted(false);
    }

    @Test
    void shouldActivateDriverWhenKycAlreadyApprovedAndTrainingCompleted() {

        driver.setVerificationStatus(VerificationStatus.APPROVED);

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.save(any(Driver.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Driver result = driverTrainingService.completeTraining(userId);

        assertTrue(result.isTrainingCompleted());
        assertNotNull(result.getTrainingCompletedAt());
        assertEquals(DriverStatus.ACTIVE, result.getDriverStatus());

        verify(driverRepository).save(driver);
    }

    @Test
    void shouldNotActivateDriverWhenKycIsPending() {

        driver.setVerificationStatus(VerificationStatus.PENDING);

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.save(any(Driver.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Driver result = driverTrainingService.completeTraining(userId);

        assertTrue(result.isTrainingCompleted());
        assertNotNull(result.getTrainingCompletedAt());
        assertEquals(DriverStatus.INACTIVE, result.getDriverStatus());
    }

    @Test
    void shouldNotReactivateSuspendedDriver() {

        driver.setVerificationStatus(VerificationStatus.APPROVED);
        driver.setDriverStatus(DriverStatus.SUSPENDED);

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.save(any(Driver.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Driver result = driverTrainingService.completeTraining(userId);

        assertTrue(result.isTrainingCompleted());
        assertEquals(DriverStatus.SUSPENDED, result.getDriverStatus());
    }

    @Test
    void shouldNotReactivateRejectedDriver() {

        driver.setVerificationStatus(VerificationStatus.APPROVED);
        driver.setDriverStatus(DriverStatus.REJECTED);

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.save(any(Driver.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Driver result = driverTrainingService.completeTraining(userId);

        assertEquals(DriverStatus.REJECTED, result.getDriverStatus());
    }

    @Test
    void shouldPreserveOriginalTrainingCompletionTimestamp() {

        driver.setTrainingCompleted(true);

        var originalTimestamp =
                java.time.OffsetDateTime.now().minusDays(2);

        driver.setTrainingCompletedAt(originalTimestamp);

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.of(driver));

        when(driverRepository.save(any(Driver.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Driver result = driverTrainingService.completeTraining(userId);

        assertEquals(originalTimestamp, result.getTrainingCompletedAt());
    }

    @Test
    void shouldRejectNullUserId() {

        assertThrows(
                ResponseStatusException.class,
                () -> driverTrainingService.completeTraining(null)
        );

        verifyNoInteractions(driverRepository);
    }

    @Test
    void shouldReturnNotFoundWhenDriverDoesNotExist() {

        when(driverRepository.findByUserId(userId))
                .thenReturn(Optional.empty());

        assertThrows(
                ResponseStatusException.class,
                () -> driverTrainingService.completeTraining(userId)
        );

        verify(driverRepository, never()).save(any(Driver.class));
    }
}
