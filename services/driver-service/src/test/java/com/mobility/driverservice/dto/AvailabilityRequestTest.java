package com.mobility.driverservice.dto;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import com.mobility.driverservice.enums.AvailabilityStatus;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

class AvailabilityRequestTest {

    private static ValidatorFactory validatorFactory;
    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidatorFactory() {
        if (validatorFactory != null) {
            validatorFactory.close();
        }
    }

    @Test
    void shouldSetAndGetAvailabilityStatus() {
        AvailabilityRequest request = new AvailabilityRequest();

        request.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

        assertEquals(
                AvailabilityStatus.AVAILABLE,
                request.getAvailabilityStatus()
        );
    }

    @Test
    void shouldMapOnlineTrueToAvailable() {
        AvailabilityRequest request = new AvailabilityRequest();

        request.setOnline(true);

        assertEquals(
                AvailabilityStatus.AVAILABLE,
                request.getAvailabilityStatus()
        );
    }

    @Test
    void shouldMapOnlineFalseToOffline() {
        AvailabilityRequest request = new AvailabilityRequest();

        request.setOnline(false);

        assertEquals(
                AvailabilityStatus.OFFLINE,
                request.getAvailabilityStatus()
        );
    }

    @Test
    void shouldSetAvailabilityStatusToNullWhenOnlineIsNull() {
        AvailabilityRequest request = new AvailabilityRequest();
        request.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

        request.setOnline(null);

        assertNull(request.getAvailabilityStatus());
    }

    @Test
    void shouldAllowNullAvailabilityStatusThroughSetter() {
        AvailabilityRequest request = new AvailabilityRequest();

        request.setAvailabilityStatus(null);

        assertNull(request.getAvailabilityStatus());
    }

    @Test
    void shouldRejectNullAvailabilityStatusDuringValidation() {
        AvailabilityRequest request = new AvailabilityRequest();

        Set<jakarta.validation.ConstraintViolation<AvailabilityRequest>> violations =
                validator.validate(request);

        assertEquals(1, violations.size());
        assertEquals(
                "Availability status is required",
                violations.iterator().next().getMessage()
        );
    }

    @Test
    void shouldPassValidationWhenAvailabilityStatusIsAvailable() {
        AvailabilityRequest request = new AvailabilityRequest();
        request.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void shouldPassValidationWhenAvailabilityStatusIsOffline() {
        AvailabilityRequest request = new AvailabilityRequest();
        request.setOnline(false);

        assertTrue(validator.validate(request).isEmpty());
    }
}
