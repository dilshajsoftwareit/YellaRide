package com.mobility.driverservice.dto;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class DriverDocumentRequestTest {

    @Test
    void shouldStoreAndReturnAllRequestFields() {
        DriverDocumentRequest request = new DriverDocumentRequest();

        LocalDate expiryDate = LocalDate.of(2030, 12, 31);
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "licence.pdf",
                "application/pdf",
                new byte[]{1, 2, 3}
        );

        request.setType("LICENCE");
        request.setDocumentNumber("DL123456789");
        request.setIssuingState("Andhra Pradesh");
        request.setExpiryDate(expiryDate);
        request.setFile(file);

        assertEquals("LICENCE", request.getType());
        assertEquals("DL123456789", request.getDocumentNumber());
        assertEquals("Andhra Pradesh", request.getIssuingState());
        assertEquals(expiryDate, request.getExpiryDate());
        assertSame(file, request.getFile());
    }

    @Test
    void shouldAllowOptionalFieldsToRemainNull() {
        DriverDocumentRequest request = new DriverDocumentRequest();

        assertNull(request.getType());
        assertNull(request.getDocumentNumber());
        assertNull(request.getIssuingState());
        assertNull(request.getExpiryDate());
        assertNull(request.getFile());
    }

    @Test
    void shouldAllowUpdatingRequestFields() {
        DriverDocumentRequest request = new DriverDocumentRequest();

        request.setType("PAN");
        request.setDocumentNumber("ABCDE1234F");
        request.setIssuingState("Telangana");

        request.setType("AADHAAR");
        request.setDocumentNumber(null);
        request.setIssuingState(null);

        assertEquals("AADHAAR", request.getType());
        assertNull(request.getDocumentNumber());
        assertNull(request.getIssuingState());
    }
}
