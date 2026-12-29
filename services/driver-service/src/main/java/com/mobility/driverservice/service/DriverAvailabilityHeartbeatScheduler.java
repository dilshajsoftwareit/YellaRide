package com.mobility.driverservice.service;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.driverservice.repository.DriverAvailabilityRepository;

/**
 * Periodically disconnects drivers whose heartbeat has expired.
 *
 * Connectivity is maintained independently of availability and ride state.
 * This scheduler never changes online preference or availability status.
 */
@Component
@EnableScheduling
public class DriverAvailabilityHeartbeatScheduler {

    private static final Logger log =
            LoggerFactory.getLogger(
                    DriverAvailabilityHeartbeatScheduler.class);

    private final DriverAvailabilityRepository availabilityRepository;
    private final Duration heartbeatTimeout;

    public DriverAvailabilityHeartbeatScheduler(
            DriverAvailabilityRepository availabilityRepository,
            @Value("${driver.availability.heartbeat-timeout-ms:45000}")
            long heartbeatTimeoutMs) {

        if (heartbeatTimeoutMs <= 0) {
            throw new IllegalArgumentException(
                    "Heartbeat timeout must be greater than zero");
        }

        this.availabilityRepository = availabilityRepository;
        this.heartbeatTimeout = Duration.ofMillis(heartbeatTimeoutMs);
    }

    @Scheduled(
            fixedDelayString =
                    "${driver.availability.cleanup-interval-ms:15000}")
    @Transactional
    public void disconnectStaleDrivers() {

        OffsetDateTime cutoff = OffsetDateTime.now(ZoneOffset.UTC)
                .minus(heartbeatTimeout);

        int disconnectedCount =
                availabilityRepository.disconnectStaleHeartbeats(cutoff);

        if (disconnectedCount > 0) {
            log.info(
                    "Disconnected {} drivers due to expired heartbeats",
                    disconnectedCount);
        }
    }
}