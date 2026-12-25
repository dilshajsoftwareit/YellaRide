
package com.mobility.vehicleservice.repository;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.mobility.vehicleservice.entity.VehicleOwnershipConsent;
import com.mobility.vehicleservice.enums.OwnershipConsentStatus;

import jakarta.persistence.LockModeType;

@Repository
public interface VehicleOwnershipConsentRepository
        extends JpaRepository<VehicleOwnershipConsent, UUID> {

    // Retrieve all consent requests for a vehicle.
    List<VehicleOwnershipConsent> findAllByVehicleId(UUID vehicleId);

    List<VehicleOwnershipConsent> findAllByVehicleIdOrderByCreatedAtDesc(
            UUID vehicleId);

    // Retrieve all consent requests submitted by a driver.
    List<VehicleOwnershipConsent> findAllByDriverId(UUID driverId);

    List<VehicleOwnershipConsent> findAllByDriverIdOrderByCreatedAtDesc(
            UUID driverId);

    // Retrieve latest consent request.
    Optional<VehicleOwnershipConsent>
    findFirstByVehicleIdOrderByCreatedAtDesc(UUID vehicleId);

    Optional<VehicleOwnershipConsent>
    findFirstByDriverIdAndVehicleIdOrderByCreatedAtDesc(
            UUID driverId,
            UUID vehicleId);

    // Retrieve consent requests by status.
    List<VehicleOwnershipConsent> findAllByConsentStatus(
            OwnershipConsentStatus consentStatus);

    List<VehicleOwnershipConsent>
    findAllByConsentStatusIn(
            Collection<OwnershipConsentStatus> statuses);

    // Check existing consent requests.
    boolean existsByVehicleIdAndConsentStatus(
            UUID vehicleId,
            OwnershipConsentStatus consentStatus);

    boolean existsByVehicleIdAndConsentStatusIn(
            UUID vehicleId,
            Collection<OwnershipConsentStatus> statuses);

    // Find consent by ID and status.
    Optional<VehicleOwnershipConsent> findByIdAndConsentStatus(
            UUID id,
            OwnershipConsentStatus consentStatus);

    // Retrieve expired OTP requests.
    List<VehicleOwnershipConsent>
    findAllByConsentStatusAndOtpExpiresAtBefore(
            OwnershipConsentStatus consentStatus,
            OffsetDateTime currentTime);

    // Lock consent record during OTP verification or status updates.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT c
        FROM VehicleOwnershipConsent c
        WHERE c.id = :consentId
        """)
    Optional<VehicleOwnershipConsent> findByIdForUpdate(
            @Param("consentId") UUID consentId);
}
