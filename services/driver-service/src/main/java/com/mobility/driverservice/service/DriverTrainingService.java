package com.mobility.driverservice.service;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;
import com.mobility.driverservice.repository.DriverRepository;

@Service
public class DriverTrainingService {

    private final DriverRepository driverRepository;

    public DriverTrainingService(DriverRepository driverRepository) {
        this.driverRepository = driverRepository;
    }

    /**
     * Marks the driver's training as completed.
     *
     * Automatically activates the driver when KYC is already approved.
     */
    @Transactional
    public Driver completeTraining(UUID userId) {

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User ID is required."
            );
        }

        Driver driver = driverRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Driver profile not found."
                ));

        // Preserve the original completion timestamp.
        if (!driver.isTrainingCompleted()) {
            driver.setTrainingCompleted(true);
            driver.setTrainingCompletedAt(OffsetDateTime.now());
        }

        // Activate only when both onboarding requirements are satisfied.
        activateIfEligible(driver);

        return driverRepository.save(driver);
    }

    /**
     * Activates an inactive driver only after KYC approval and
     * successful training completion.
     *
     * Suspended and rejected drivers are never automatically reactivated.
     */
    private void activateIfEligible(Driver driver) {

        boolean kycApproved =
                driver.getVerificationStatus() == VerificationStatus.APPROVED;

        boolean trainingCompleted = driver.isTrainingCompleted();

        boolean currentlyInactive =
                driver.getDriverStatus() == DriverStatus.INACTIVE;

        if (kycApproved && trainingCompleted && currentlyInactive) {
            driver.setDriverStatus(DriverStatus.ACTIVE);
        }
    }
}