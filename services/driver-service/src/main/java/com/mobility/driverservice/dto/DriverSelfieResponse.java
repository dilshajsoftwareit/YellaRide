
package com.mobility.driverservice.dto;

import java.time.OffsetDateTime;

public class DriverSelfieResponse {

    private String selfieUri;
    private OffsetDateTime uploadedAt;

    public DriverSelfieResponse() {
    }

    public DriverSelfieResponse(
            String selfieUri,
            OffsetDateTime uploadedAt) {

        this.selfieUri = selfieUri;
        this.uploadedAt = uploadedAt;
    }

    public String getSelfieUri() {
        return selfieUri;
    }

    public void setSelfieUri(String selfieUri) {
        this.selfieUri = selfieUri;
    }

    public OffsetDateTime getUploadedAt() {
        return uploadedAt;
    }

    public void setUploadedAt(OffsetDateTime uploadedAt) {
        this.uploadedAt = uploadedAt;
    }
}
