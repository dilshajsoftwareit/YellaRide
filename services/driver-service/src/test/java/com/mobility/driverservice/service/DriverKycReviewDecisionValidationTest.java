package com.mobility.driverservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.dto.DriverKycReviewDecisionRequest;
import com.mobility.driverservice.mapper.DriverDocumentMapper;
import com.mobility.driverservice.repository.DriverDocumentRepository;
import com.mobility.driverservice.repository.DriverPersonalDetailsRepository;
import com.mobility.driverservice.repository.DriverSelfieRepository;
import com.mobility.driverservice.repository.DriverRepository;

@ExtendWith(MockitoExtension.class)
class DriverKycReviewDecisionValidationTest {

    @Mock
    private DriverRepository driverRepository;

    @Mock
    private DriverDocumentRepository documentRepository;

    @Mock
    private DriverSelfieRepository selfieRepository;

    @Mock
    private DriverPersonalDetailsRepository personalDetailsRepository;

    private DriverKycReviewService service;

    @BeforeEach
    void setUp() {
        service = new DriverKycReviewService(
                driverRepository,
                documentRepository,
                new DriverDocumentMapper(),
                selfieRepository,
                personalDetailsRepository
        );
    }

    @Test
    void shouldRejectApplicationDecisionWhenApprovalIsMissing() {
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.decideApplication(UUID.randomUUID(), request)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(driverRepository, documentRepository, selfieRepository, personalDetailsRepository);
    }

    @Test
    void shouldRejectDocumentDecisionWhenApprovalIsMissing() {
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.reviewDocument(
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        request)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(driverRepository, documentRepository, selfieRepository, personalDetailsRepository);
    }

    @Test
    void shouldRejectExplicitNullApprovalDecision() {
        DriverKycReviewDecisionRequest request =
                new DriverKycReviewDecisionRequest();

        request.setApproved(null);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.decideApplication(UUID.randomUUID(), request)
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(driverRepository, documentRepository, selfieRepository, personalDetailsRepository);
    }
}
