package com.mobility.driverservice.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverAvailability;
import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.enums.ConnectivityStatus;
import com.mobility.driverservice.repository.DriverAvailabilityRepository;
import com.mobility.driverservice.repository.DriverRepository;

@Testcontainers
@SpringBootTest(
    classes = DriverAvailabilityRepositoryIntegrationTest.TestApplication.class,
    webEnvironment = SpringBootTest.WebEnvironment.NONE
)
class DriverAvailabilityRepositoryIntegrationTest {

    @Container
    private static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16")
                    .withDatabaseName("driver_availability_test")
                    .withUsername("test_user")
                    .withPassword("test_password");

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.jpa.open-in-view", () -> false);
        registry.add("eureka.client.enabled", () -> false);
    }

    @Autowired
    private DriverAvailabilityRepository availabilityRepository;

    @Autowired
    private DriverRepository driverRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void cleanPreviousTestData() {
        availabilityRepository.deleteAllInBatch();
        driverRepository.deleteAllInBatch();
    }

    @Test
    @Transactional
    void shouldDisconnectOnlyExpiredConnectedHeartbeats()
            throws InterruptedException {

        DriverAvailability staleAvailable = createAvailability(
                AvailabilityStatus.AVAILABLE,
                true,
                ConnectivityStatus.CONNECTED);

        DriverAvailability freshBusy = createAvailability(
                AvailabilityStatus.BUSY,
                true,
                ConnectivityStatus.CONNECTED);

        DriverAvailability alreadyDisconnected = createAvailability(
                AvailabilityStatus.OFFLINE,
                false,
                ConnectivityStatus.DISCONNECTED);

        OffsetDateTime staleHeartbeat =
                OffsetDateTime.now(ZoneOffset.UTC).minusMinutes(5);

        OffsetDateTime freshHeartbeat =
                OffsetDateTime.now(ZoneOffset.UTC).minusSeconds(5);

        setHeartbeat(staleAvailable, staleHeartbeat);
        setHeartbeat(freshBusy, freshHeartbeat);

        OffsetDateTime oldUpdatedAt =
                OffsetDateTime.now(ZoneOffset.UTC).minusHours(1);

        jdbcTemplate.update(
                """
                UPDATE driver_availability
                SET updated_at = ?
                WHERE id = ?
                """,
                oldUpdatedAt,
                staleAvailable.getId());

        OffsetDateTime cutoff =
                OffsetDateTime.now(ZoneOffset.UTC).minusSeconds(45);

        int disconnectedCount =
                availabilityRepository.disconnectStaleHeartbeats(cutoff);

        assertEquals(
                1,
                disconnectedCount,
                "Only the expired connected heartbeat should be disconnected");

        DriverAvailability staleResult =
                availabilityRepository.findById(staleAvailable.getId())
                        .orElseThrow();

        DriverAvailability freshResult =
                availabilityRepository.findById(freshBusy.getId())
                        .orElseThrow();

        DriverAvailability disconnectedResult =
                availabilityRepository.findById(
                        alreadyDisconnected.getId()).orElseThrow();

        assertEquals(
                ConnectivityStatus.DISCONNECTED,
                staleResult.getConnectivityStatus());

        assertEquals(
                AvailabilityStatus.AVAILABLE,
                staleResult.getAvailabilityStatus());

        assertTrue(staleResult.isOnlinePreference());

        assertNotNull(staleResult.getUpdatedAt());

        assertTrue(
                staleResult.getUpdatedAt().isAfter(oldUpdatedAt),
                "Bulk update must explicitly update updatedAt");

        assertEquals(
                ConnectivityStatus.CONNECTED,
                freshResult.getConnectivityStatus(),
                "Fresh heartbeat must remain connected");

        assertEquals(
                AvailabilityStatus.BUSY,
                freshResult.getAvailabilityStatus());

        assertTrue(freshResult.isOnlinePreference());

        assertEquals(
                ConnectivityStatus.DISCONNECTED,
                disconnectedResult.getConnectivityStatus());

        assertEquals(
                AvailabilityStatus.OFFLINE,
                disconnectedResult.getAvailabilityStatus());

        assertFalse(disconnectedResult.isOnlinePreference());
    }

    private DriverAvailability createAvailability(
            AvailabilityStatus availabilityStatus,
            boolean onlinePreference,
            ConnectivityStatus connectivityStatus) {

        Driver driver = new Driver();
        driver.setUserId(UUID.randomUUID());

        Driver savedDriver = driverRepository.saveAndFlush(driver);

        DriverAvailability availability = new DriverAvailability();
        availability.setDriver(savedDriver);
        availability.setAvailabilityStatus(availabilityStatus);
        availability.setOnlinePreference(onlinePreference);
        availability.setConnectivityStatus(connectivityStatus);

        return availabilityRepository.saveAndFlush(availability);
    }

    private void setHeartbeat(
            DriverAvailability availability,
            OffsetDateTime heartbeatAt) {

        jdbcTemplate.update(
                """
                UPDATE driver_availability
                SET last_heartbeat_at = ?
                WHERE id = ?
                """,
                heartbeatAt,
                availability.getId());
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration(excludeName = {
        "org.springframework.boot.autoconfigure.data.redis.RedisAutoConfiguration",
        "org.springframework.boot.autoconfigure.amqp.RabbitAutoConfiguration",
        "org.springframework.boot.autoconfigure.security.servlet.SecurityAutoConfiguration"
    })
    @EntityScan("com.mobility.driverservice.entity")
    @EnableJpaRepositories("com.mobility.driverservice.repository")
    static class TestApplication {
    }
}
