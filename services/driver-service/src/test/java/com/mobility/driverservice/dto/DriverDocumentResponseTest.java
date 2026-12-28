package com.mobility.driverservice.dto;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;

class DriverDocumentResponseTest {

    @Test
    void shouldStoreAndReturnAllResponseFields() {
        DriverDocumentResponse response = new DriverDocumentResponse();

        UUID id = UUID.randomUUID();
        LocalDate expiryDate = LocalDate.of(2030, 12, 31);
        OffsetDateTime updatedAt = OffsetDateTime.now();

        response.setId(id);
        response.setType("licence");
        response.setTitleKey("driver.documents.licence");
        response.setStatus("verified");
        response.setOriginalFileName("licence.pdf");
        response.setFileUri("/api/v1/driver/documents/licence/file");
        response.setDocumentNumber("DL-123");
        response.setIssuingState("Andhra Pradesh");
        response.setExpiryDate(expiryDate);
        response.setRejectionReason("Rejected previously");
        response.setUpdatedAt(updatedAt);

        assertEquals(id, response.getId());
        assertEquals("licence", response.getType());
        assertEquals("driver.documents.licence", response.getTitleKey());
        assertEquals("verified", response.getStatus());
        assertEquals("licence.pdf", response.getOriginalFileName());
        assertEquals(
                "/api/v1/driver/documents/licence/file",
                response.getFileUri()
        );
        assertEquals("DL-123", response.getDocumentNumber());
        assertEquals("Andhra Pradesh", response.getIssuingState());
        assertEquals(expiryDate, response.getExpiryDate());
        assertEquals("Rejected previously", response.getRejectionReason());
        assertEquals(updatedAt, response.getUpdatedAt());
    }

    @Test
    void shouldAllowOptionalResponseFieldsToBeNull() {
        DriverDocumentResponse response = new DriverDocumentResponse();

        assertNull(response.getId());
        assertNull(response.getType());
        assertNull(response.getTitleKey());
        assertNull(response.getStatus());
        assertNull(response.getOriginalFileName());
        assertNull(response.getFileUri());
        assertNull(response.getDocumentNumber());
        assertNull(response.getIssuingState());
        assertNull(response.getExpiryDate());
        assertNull(response.getRejectionReason());
        assertNull(response.getUpdatedAt());
    }
}
