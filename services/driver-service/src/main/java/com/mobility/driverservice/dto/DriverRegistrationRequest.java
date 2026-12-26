
package com.mobility.driverservice.dto;

import jakarta.validation.constraints.Size;

public class DriverRegistrationRequest {

    @Size(max = 50, message = "License number cannot exceed 50 characters")
    private String licenseNumber;

    public String getLicenseNumber() {
        return licenseNumber;
    }

    public void setLicenseNumber(String licenseNumber) {
        this.licenseNumber = licenseNumber;
    }
}
