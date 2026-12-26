
package com.mobility.driverservice.dto;
 
import java.time.OffsetDateTime;
import java.util.UUID;
 
import com.mobility.driverservice.enums.AvailabilityStatus;
 
public class AvailabilityResponse {
 
    private UUID driverId;
 
    private AvailabilityStatus availabilityStatus;
 
    private OffsetDateTime lastActiveAt;
 
    private OffsetDateTime updatedAt;
 
    public UUID getDriverId() {
        return driverId;
    }
 
    public void setDriverId(UUID driverId) {
        this.driverId = driverId;
    }
 
    public AvailabilityStatus getAvailabilityStatus() {
        return availabilityStatus;
    }
 
    public void setAvailabilityStatus(
            AvailabilityStatus availabilityStatus) {
        this.availabilityStatus = availabilityStatus;
    }
 
    public OffsetDateTime getLastActiveAt() {
        return lastActiveAt;
    }
 
    public void setLastActiveAt(OffsetDateTime lastActiveAt) {
        this.lastActiveAt = lastActiveAt;
    }
 
    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
 
    public void setUpdatedAt(OffsetDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
