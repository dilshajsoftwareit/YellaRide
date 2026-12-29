package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.mobility.driverservice.repository.DriverAvailabilityRepository;

@ExtendWith(MockitoExtension.class)
class DriverAvailabilityHeartbeatSchedulerTest {

    @Mock
    private DriverAvailabilityRepository availabilityRepository;

    private DriverAvailabilityHeartbeatScheduler scheduler;

    @BeforeEach
    void setUp() {
        scheduler = new DriverAvailabilityHeartbeatScheduler(
                availabilityRepository,
                45_000L);
    }

    @Test
    void disconnectStaleDriversShouldUpdateRepositoryWithCutoff() {
        when(availabilityRepository.disconnectStaleHeartbeats(any(
                OffsetDateTime.class))).thenReturn(2);

        OffsetDateTime beforeExecution =
                OffsetDateTime.now(ZoneOffset.UTC);

        scheduler.disconnectStaleDrivers();

        OffsetDateTime afterExecution =
                OffsetDateTime.now(ZoneOffset.UTC);

        verify(availabilityRepository).disconnectStaleHeartbeats(
                org.mockito.ArgumentMatchers.argThat(cutoff ->
                        cutoff != null
                                && !cutoff.isBefore(
                                        beforeExecution.minusSeconds(45))
                                && !cutoff.isAfter(
                                        afterExecution.minusSeconds(45))));

        verifyNoMoreInteractions(availabilityRepository);
    }

    @Test
    void disconnectStaleDriversShouldHandleZeroUpdatedRecords() {
        when(availabilityRepository.disconnectStaleHeartbeats(any(
                OffsetDateTime.class))).thenReturn(0);

        assertDoesNotThrow(scheduler::disconnectStaleDrivers);

        verify(availabilityRepository).disconnectStaleHeartbeats(
                any(OffsetDateTime.class));

        verifyNoMoreInteractions(availabilityRepository);
    }

    @Test
    void constructorShouldRejectZeroHeartbeatTimeout() {
        assertThrows(
                IllegalArgumentException.class,
                () -> new DriverAvailabilityHeartbeatScheduler(
                        availabilityRepository,
                        0L));
    }

    @Test
    void constructorShouldRejectNegativeHeartbeatTimeout() {
        assertThrows(
                IllegalArgumentException.class,
                () -> new DriverAvailabilityHeartbeatScheduler(
                        availabilityRepository,
                        -1L));
    }
}