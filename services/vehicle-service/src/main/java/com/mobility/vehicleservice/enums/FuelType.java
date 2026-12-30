package com.mobility.vehicleservice.enums;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;

public enum FuelType {

    PETROL,
    DIESEL,
    CNG,
    ELECTRIC,
    HYBRID,
    OTHER;

    @JsonCreator
    public static FuelType fromJson(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return FuelType.valueOf(
                value.trim().toUpperCase(Locale.ROOT)
        );
    }
}
