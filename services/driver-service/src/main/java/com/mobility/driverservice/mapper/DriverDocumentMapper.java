
package com.mobility.driverservice.mapper;

import org.springframework.stereotype.Component;

import com.mobility.driverservice.dto.DriverDocumentResponse;
import com.mobility.driverservice.entity.DriverDocument;

@Component
public class DriverDocumentMapper {

    public DriverDocumentResponse toResponse(DriverDocument document) {

        if (document == null) {
            return null;
        }

        DriverDocumentResponse response = new DriverDocumentResponse();

        response.setId(document.getId());

        response.setType(
                DriverDocumentResponse.mapDocumentType(
                        document.getDocumentType()
                )
        );

        response.setTitleKey(
                DriverDocumentResponse.mapTitleKey(
                        document.getDocumentType()
                )
        );

        response.setStatus(
                DriverDocumentResponse.mapDocumentStatus(
                        document.getStatus()
                )
        );

        response.setOriginalFileName(document.getOriginalFileName());

        response.setIssuingState(document.getIssuingState());

        response.setExpiryDate(document.getExpiryDate());

        response.setRejectionReason(document.getRejectionReason());

        response.setUpdatedAt(document.getUpdatedAt());

        // Never expose private storage keys or encrypted document numbers.
        response.setFileUri(null);
        response.setDocumentNumber(null);

        return response;
    }
}
