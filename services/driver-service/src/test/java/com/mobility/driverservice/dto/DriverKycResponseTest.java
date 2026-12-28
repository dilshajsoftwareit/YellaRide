package com.mobility.driverservice.dto;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class DriverKycResponseTest {

    @Test
    void shouldCreateEmptyResponse() {
        DriverKycResponse response = new DriverKycResponse();

        assertNull(response.getKycStatus());
    }

    @Test
    void shouldCreateResponseWithStatus() {
        DriverKycResponse response =
                new DriverKycResponse("PENDING_REVIEW");

        assertEquals("PENDING_REVIEW", response.getKycStatus());
    }

    @Test
    void shouldUpdateKycStatus() {
        DriverKycResponse response = new DriverKycResponse();

        response.setKycStatus("APPROVED");

        assertEquals("APPROVED", response.getKycStatus());
    }

    @Test
    void shouldAllowNullKycStatus() {
        DriverKycResponse response =
                new DriverKycResponse("REJECTED");

        response.setKycStatus(null);

        assertNull(response.getKycStatus());
    }
}
