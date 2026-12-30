package com.mobility.vehicleservice.enums;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;

public enum VehicleType {

    BIKE,
    AUTO,
    CAB;

    @JsonCreator
    public static VehicleType fromJson(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return VehicleType.valueOf(
                value.trim().toUpperCase(Locale.ROOT)
        );
    }
}
