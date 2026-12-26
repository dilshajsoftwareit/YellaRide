package com.mobility.driverservice.controller;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mobility.driverservice.entity.Driver;
import com.mobility.driverservice.security.AuthenticatedUser;
import com.mobility.driverservice.service.DriverTrainingService;

@RestController
@RequestMapping("/api/v1/driver/training")
public class DriverTrainingController {

    private final DriverTrainingService trainingService;

    public DriverTrainingController(
            DriverTrainingService trainingService) {
        this.trainingService = trainingService;
    }

    /**
     * Marks the authenticated driver's training as completed.
     */
    @PostMapping("/complete")
    public ResponseEntity<TrainingCompletionResponse> completeTraining(
            @AuthenticationPrincipal Jwt jwt) {

        UUID userId = AuthenticatedUser.getUserId(jwt);

        Driver driver = trainingService.completeTraining(userId);

        return ResponseEntity.ok(
                new TrainingCompletionResponse(
                        true,
                        driver.isTrainingCompleted(),
                        driver.getTrainingCompletedAt()
                )
        );
    }

    public record TrainingCompletionResponse(
            boolean success,
            boolean trainingCompleted,
            java.time.OffsetDateTime completedAt) {
    }
}