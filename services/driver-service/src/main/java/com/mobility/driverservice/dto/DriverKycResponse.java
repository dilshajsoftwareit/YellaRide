
package com.mobility.driverservice.dto;

public class DriverKycResponse {

    private String kycStatus;

    public DriverKycResponse() {
    }

    public DriverKycResponse(String kycStatus) {
        this.kycStatus = kycStatus;
    }

    public String getKycStatus() {
        return kycStatus;
    }

    public void setKycStatus(String kycStatus) {
        this.kycStatus = kycStatus;
    }
}
