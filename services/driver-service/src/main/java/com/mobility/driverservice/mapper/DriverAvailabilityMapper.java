

package com.mobility.driverservice.mapper;
 
import org.springframework.stereotype.Component;
 
import com.mobility.driverservice.dto.AvailabilityResponse;

import com.mobility.driverservice.entity.DriverAvailability;
 
@Component

public class DriverAvailabilityMapper {
 
    // Convert DriverAvailability Entity to Response DTO

    public AvailabilityResponse toResponse(

            DriverAvailability availability) {
 
        AvailabilityResponse response = new AvailabilityResponse();
 
        response.setDriverId(

                availability.getDriver().getId()

        );
 
        response.setAvailabilityStatus(

                availability.getAvailabilityStatus()

        );
 
        response.setLastActiveAt(

                availability.getLastActiveAt()

        );
 
        response.setUpdatedAt(

                availability.getUpdatedAt()

        );
 
        return response;

    }

}

 