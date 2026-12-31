package com.mobility.driverservice.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.service.DriverTrainingService;

@ExtendWith(MockitoExtension.class)
class DriverTrainingControllerTest {

    private static final UUID USER_ID =
            UUID.fromString("11111111-1111-1111-1111-111111111111");

    @Mock
    private DriverTrainingService trainingService;

    private DriverTrainingController controller;
    private Jwt jwt;

    @BeforeEach
    void setUp() {
        controller = new DriverTrainingController(trainingService);

        jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject(USER_ID.toString())
                .build();
    }

    @Test
    void shouldCompleteTrainingForAuthenticatedDriver() {
        OffsetDateTime completedAt =
                OffsetDateTime.parse("2026-12-29T10:00:00Z");

        Driver driver = new Driver();
        driver.setUserId(USER_ID);
        driver.setTrainingCompleted(true);
        driver.setTrainingCompletedAt(completedAt);

        when(trainingService.completeTraining(USER_ID))
                .thenReturn(driver);

        ResponseEntity<DriverTrainingController.TrainingCompletionResponse>
                response = controller.completeTraining(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(true, response.getBody().success());
        assertEquals(true, response.getBody().trainingCompleted());
        assertEquals(completedAt, response.getBody().completedAt());

        verify(trainingService).completeTraining(USER_ID);
    }

    @Test
    void shouldReturnFalseWhenTrainingIsNotCompleted() {
        Driver driver = new Driver();
        driver.setUserId(USER_ID);
        driver.setTrainingCompleted(false);

        when(trainingService.completeTraining(USER_ID))
                .thenReturn(driver);

        ResponseEntity<DriverTrainingController.TrainingCompletionResponse>
                response = controller.completeTraining(jwt);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(true, response.getBody().success());
        assertEquals(false, response.getBody().trainingCompleted());
        assertEquals(null, response.getBody().completedAt());

        verify(trainingService).completeTraining(USER_ID);
    }

    @Test
    void shouldRejectNullJwt() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.completeTraining(null)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(trainingService);
    }

    @Test
    void shouldRejectInvalidJwtSubject() {
        Jwt invalidJwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .subject("not-a-uuid")
                .build();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> controller.completeTraining(invalidJwt)
        );

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(trainingService);
    }

    @Test
    void shouldPropagateTrainingServiceException() {
        RuntimeException expected =
                new RuntimeException("Training completion failed");

        when(trainingService.completeTraining(USER_ID))
                .thenThrow(expected);

        RuntimeException actual = assertThrows(
                RuntimeException.class,
                () -> controller.completeTraining(jwt)
        );

        assertSame(expected, actual);
        verify(trainingService).completeTraining(USER_ID);
    }
}
