package com.mobility.vehicleservice.enums;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;

public enum OwnershipType {

    OWN,
    BORROWED;

    @JsonCreator
    public static OwnershipType fromJson(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return OwnershipType.valueOf(
                value.trim().toUpperCase(Locale.ROOT)
        );
    }
}
