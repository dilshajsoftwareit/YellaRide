package com.mobility.driverservice.mapper;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.mobility.driverservice.dto.DriverDocumentResponse;
import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentStatus;
import com.mobility.driverservice.enums.DriverDocumentType;

class DriverDocumentMapperTest {

    private final DriverDocumentMapper mapper =
            new DriverDocumentMapper();

    @Test
    void shouldReturnNullWhenDocumentIsNull() {
        assertNull(mapper.toResponse(null));
    }

    @Test
    void shouldMapDocumentFieldsWithoutExposingPrivateData() {
        UUID documentId = UUID.randomUUID();

        DriverDocument document = new DriverDocument();
        document.setId(documentId);
        document.setDocumentType(DriverDocumentType.LICENCE);
        document.setStatus(DriverDocumentStatus.UPLOADED);
        document.setOriginalFileName("licence.pdf");
        document.setIssuingState("Andhra Pradesh");
        document.setExpiryDate(LocalDate.of(2030, 12, 31));
        document.setRejectionReason("Previous review note");
        document.setStorageKey("private/driver/licence.pdf");
        document.setDocumentNumberEncrypted("encrypted-sensitive-number");

        DriverDocumentResponse response = mapper.toResponse(document);

        assertEquals(documentId, response.getId());
        assertEquals("licence", response.getType());
        assertEquals("driver.documents.licence", response.getTitleKey());
        assertEquals("pending", response.getStatus());
        assertEquals("licence.pdf", response.getOriginalFileName());
        assertEquals("Andhra Pradesh", response.getIssuingState());
        assertEquals(LocalDate.of(2030, 12, 31), response.getExpiryDate());
        assertEquals("Previous review note", response.getRejectionReason());

        assertNull(response.getFileUri());
        assertNull(response.getDocumentNumber());
    }

    @Test
    void shouldMapAllDocumentTypes() {
        assertEquals(
                "licence",
                DriverDocumentResponse.mapDocumentType(DriverDocumentType.LICENCE)
        );
        assertEquals(
                "rc",
                DriverDocumentResponse.mapDocumentType(DriverDocumentType.RC)
        );
        assertEquals(
                "aadhaar",
                DriverDocumentResponse.mapDocumentType(DriverDocumentType.AADHAAR)
        );
        assertEquals(
                "pan",
                DriverDocumentResponse.mapDocumentType(DriverDocumentType.PAN)
        );
        assertNull(DriverDocumentResponse.mapDocumentType(null));
    }

    @Test
    void shouldMapAllDocumentTitleKeys() {
        assertEquals(
                "driver.documents.licence",
                DriverDocumentResponse.mapTitleKey(DriverDocumentType.LICENCE)
        );
        assertEquals(
                "driver.documents.rc",
                DriverDocumentResponse.mapTitleKey(DriverDocumentType.RC)
        );
        assertEquals(
                "driver.documents.aadhaar",
                DriverDocumentResponse.mapTitleKey(DriverDocumentType.AADHAAR)
        );
        assertEquals(
                "driver.documents.pan",
                DriverDocumentResponse.mapTitleKey(DriverDocumentType.PAN)
        );
        assertNull(DriverDocumentResponse.mapTitleKey(null));
    }

    @Test
    void shouldMapAllDocumentStatuses() {
        assertEquals("pending",
                DriverDocumentResponse.mapDocumentStatus(
                        DriverDocumentStatus.UPLOADED));
        assertEquals("pending",
                DriverDocumentResponse.mapDocumentStatus(
                        DriverDocumentStatus.PENDING));
        assertEquals("pending",
                DriverDocumentResponse.mapDocumentStatus(
                        DriverDocumentStatus.UNDER_REVIEW));
        assertEquals("verified",
                DriverDocumentResponse.mapDocumentStatus(
                        DriverDocumentStatus.APPROVED));
        assertEquals("rejected",
                DriverDocumentResponse.mapDocumentStatus(
                        DriverDocumentStatus.REJECTED));
        assertEquals("rejected",
                DriverDocumentResponse.mapDocumentStatus(
                        DriverDocumentStatus.VERIFICATION_FAILED));
        assertEquals("expired",
                DriverDocumentResponse.mapDocumentStatus(
                        DriverDocumentStatus.EXPIRED));
        assertEquals("not_uploaded",
                DriverDocumentResponse.mapDocumentStatus(null));
    }
}
