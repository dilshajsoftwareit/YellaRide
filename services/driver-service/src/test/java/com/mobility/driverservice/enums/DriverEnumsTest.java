package com.mobility.driverservice.enums;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class DriverEnumsTest {

    @Test
    void availabilityStatusContainsExpectedValues() {
        assertArrayEquals(
                new AvailabilityStatus[] {
                        AvailabilityStatus.OFFLINE,
                        AvailabilityStatus.AVAILABLE,
                        AvailabilityStatus.BUSY
                },
                AvailabilityStatus.values());
    }

    @Test
    void driverDocumentStatusContainsExpectedValues() {
        assertArrayEquals(
                new DriverDocumentStatus[] {
                        DriverDocumentStatus.PENDING,
                        DriverDocumentStatus.UPLOADED,
                        DriverDocumentStatus.UNDER_REVIEW,
                        DriverDocumentStatus.APPROVED,
                        DriverDocumentStatus.REJECTED,
                        DriverDocumentStatus.EXPIRED,
                        DriverDocumentStatus.VERIFICATION_FAILED
                },
                DriverDocumentStatus.values());
    }

    @Test
    void driverStatusContainsExpectedValues() {
        assertArrayEquals(
                new DriverStatus[] {
                        DriverStatus.ACTIVE,
                        DriverStatus.INACTIVE,
                        DriverStatus.SUSPENDED,
                        DriverStatus.REJECTED
                },
                DriverStatus.values());
    }

    @Test
    void verificationStatusContainsExpectedValues() {
        assertArrayEquals(
                new VerificationStatus[] {
                        VerificationStatus.PENDING,
                        VerificationStatus.UNDER_REVIEW,
                        VerificationStatus.APPROVED,
                        VerificationStatus.REJECTED
                },
                VerificationStatus.values());
    }

    @Test
    void documentTypeConvertsAllSupportedApiValues() {
        assertEquals(DriverDocumentType.LICENCE,
                DriverDocumentType.fromValue("licence"));
        assertEquals(DriverDocumentType.RC,
                DriverDocumentType.fromValue("rc"));
        assertEquals(DriverDocumentType.AADHAAR,
                DriverDocumentType.fromValue("aadhaar"));
        assertEquals(DriverDocumentType.PAN,
                DriverDocumentType.fromValue("pan"));
    }

    @Test
    void documentTypeConversionIgnoresCaseAndSurroundingWhitespace() {
        assertEquals(DriverDocumentType.LICENCE,
                DriverDocumentType.fromValue("  LICENCE "));
        assertEquals(DriverDocumentType.AADHAAR,
                DriverDocumentType.fromValue(" Aadhaar "));
    }

    @Test
    void documentTypeConvertsBackToLowercaseApiValue() {
        assertEquals("licence", DriverDocumentType.LICENCE.toApiValue());
        assertEquals("rc", DriverDocumentType.RC.toApiValue());
        assertEquals("aadhaar", DriverDocumentType.AADHAAR.toApiValue());
        assertEquals("pan", DriverDocumentType.PAN.toApiValue());
    }

    @Test
    void documentTypeRejectsNullAndBlankValues() {
        assertThrows(IllegalArgumentException.class,
                () -> DriverDocumentType.fromValue(null));
        assertThrows(IllegalArgumentException.class,
                () -> DriverDocumentType.fromValue(""));
        assertThrows(IllegalArgumentException.class,
                () -> DriverDocumentType.fromValue("   "));
    }

    @Test
    void documentTypeRejectsUnsupportedValue() {
        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> DriverDocumentType.fromValue("passport"));

        assertTrue(exception.getMessage().contains("passport"));
    }
}
