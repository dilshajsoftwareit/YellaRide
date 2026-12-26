

package com.mobility.driverservice.dto;
 
import com.mobility.driverservice.enums.AvailabilityStatus;
 
import jakarta.validation.constraints.NotNull;
 
public class AvailabilityRequest {
 
    @NotNull(message = "Availability status is required")

    private AvailabilityStatus availabilityStatus;
 
    public AvailabilityStatus getAvailabilityStatus() {

        return availabilityStatus;

    }
 
    public void setAvailabilityStatus(

            AvailabilityStatus availabilityStatus) {

        this.availabilityStatus = availabilityStatus;

    }

}

 