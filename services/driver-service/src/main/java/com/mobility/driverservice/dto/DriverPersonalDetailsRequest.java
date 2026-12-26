
package com.mobility.driverservice.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class DriverPersonalDetailsRequest {

    @Size(max = 2048, message = "Avatar URI must not exceed 2048 characters")
    private String avatarUri;

    @Pattern(
        regexp = "(?i)^(male|female|other|prefer_not_to_say)$",
        message = "Invalid gender value"
    )
    private String gender;

    @Pattern(
        regexp = "^[6-9][0-9]{9}$",
        message = "Enter a valid 10-digit Indian mobile number"
    )
    private String emergencyContactPhone;

    public String getAvatarUri() {
        return avatarUri;
    }

    public void setAvatarUri(String avatarUri) {
        this.avatarUri = avatarUri;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public String getEmergencyContactPhone() {
        return emergencyContactPhone;
    }

    public void setEmergencyContactPhone(String emergencyContactPhone) {
        this.emergencyContactPhone = emergencyContactPhone;
    }
}
