
package com.mobility.driverservice.mapper;

import org.springframework.stereotype.Component;

import com.mobility.driverservice.dto.AvailabilityResponse;
import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.entity.DriverAvailability;
import com.mobility.driverservice.enums.AvailabilityStatus;
import com.mobility.driverservice.enums.ConnectivityStatus;
import com.mobility.driverservice.enums.DriverStatus;
import com.mobility.driverservice.enums.VerificationStatus;

@Component
public class DriverAvailabilityMapper {

    public AvailabilityResponse toResponse(
            DriverAvailability availability) {

        AvailabilityResponse response = new AvailabilityResponse();

        Driver driver = availability.getDriver();

        response.setDriverId(driver.getId());

        response.setAvailabilityStatus(
                availability.getAvailabilityStatus());

        response.setOnline(availability.isOnlinePreference());

        response.setConnectivityStatus(
                availability.getConnectivityStatus());

        response.setLastActiveAt(availability.getLastActiveAt());

        response.setLastHeartbeatAt(
                availability.getLastHeartbeatAt());

        response.setUpdatedAt(availability.getUpdatedAt());

        boolean eligible =
                driver.getDriverStatus() == DriverStatus.ACTIVE
                && driver.getVerificationStatus()
                        == VerificationStatus.APPROVED
                && driver.isTrainingCompleted();

        response.setDispatchEligible(
                availability.getAvailabilityStatus()
                        == AvailabilityStatus.AVAILABLE
                && availability.getConnectivityStatus()
                        == ConnectivityStatus.CONNECTED
                && availability.isOnlinePreference()
                && eligible
        );

        return response;
    }
}
