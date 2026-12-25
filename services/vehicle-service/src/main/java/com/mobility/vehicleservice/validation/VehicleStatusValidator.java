
package com.mobility.vehicleservice.validation;

import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.mobility.vehicleservice.enums.VehicleStatus;

@Component
public class VehicleStatusValidator {

    private static final Map<VehicleStatus, Set<VehicleStatus>> ALLOWED_TRANSITIONS =
            Map.of(
                    VehicleStatus.PENDING,
                    Set.of(
                            VehicleStatus.UNDER_REVIEW,
                            VehicleStatus.REJECTED
                    ),

                    VehicleStatus.UNDER_REVIEW,
                    Set.of(
                            VehicleStatus.ACTIVE,
                            VehicleStatus.REJECTED
                    ),

                    VehicleStatus.ACTIVE,
                    Set.of(
                            VehicleStatus.SUSPENDED
                    ),

                    VehicleStatus.SUSPENDED,
                    Set.of(
                            VehicleStatus.ACTIVE
                    ),

                    VehicleStatus.REJECTED,
                    Set.of()
            );

    /**
     * Validates whether a vehicle can move
     * from its current status to the requested status.
     */
    public void validateTransition(
            VehicleStatus currentStatus,
            VehicleStatus newStatus) {

        if (currentStatus == null) {
            throw new IllegalArgumentException(
                    "Current vehicle status cannot be null."
            );
        }

        if (newStatus == null) {
            throw new IllegalArgumentException(
                    "New vehicle status cannot be null."
            );
        }

        if (currentStatus == newStatus) {
            throw new IllegalArgumentException(
                    "Vehicle is already in " + currentStatus + " status."
            );
        }

        Set<VehicleStatus> allowedStatuses =
                ALLOWED_TRANSITIONS.get(currentStatus);

        if (allowedStatuses == null || !allowedStatuses.contains(newStatus)) {
            throw new IllegalArgumentException(
                    "Invalid vehicle status transition: "
                            + currentStatus + " -> " + newStatus
            );
        }
    }
}
