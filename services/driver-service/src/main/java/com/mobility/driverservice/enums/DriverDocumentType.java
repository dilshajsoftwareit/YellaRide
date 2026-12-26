package com.mobility.driverservice.enums;

public enum DriverDocumentType {

    LICENCE,
    RC,
    AADHAAR,
    PAN;

    public static DriverDocumentType fromValue(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(
                    "Document type is required.");
        }

        return switch (value.trim().toLowerCase()) {
            case "licence" -> LICENCE;
            case "rc" -> RC;
            case "aadhaar" -> AADHAAR;
            case "pan" -> PAN;
            default -> throw new IllegalArgumentException(
                    "Unsupported document type: " + value);
        };
    }

    public String toApiValue() {
        return name().toLowerCase();
    }
}