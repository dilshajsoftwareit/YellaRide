package com.mobility.vehicleservice.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import com.mobility.vehicleservice.mapper.VehicleMapper;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.security.AuthenticatedDriverProvider;
import com.mobility.vehicleservice.validation.VehicleStatusValidator;

@ExtendWith(MockitoExtension.class)
class VehicleStatusAuthorizationTest {
    @Mock VehicleRepository vehicleRepository;
    @Mock VehicleMapper vehicleMapper;
    @Mock VehicleStatusValidator vehicleStatusValidator;
    @Mock VehicleEligibilityService vehicleEligibilityService;
    @Mock AuthenticatedDriverProvider authenticatedDriverProvider;

    private VehicleService createService() {
        return new VehicleService(
                vehicleRepository, vehicleMapper, vehicleStatusValidator,
                vehicleEligibilityService, authenticatedDriverProvider);
    }

    @Test
    void operationsCannotChangeVehicleVerificationStatus() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(false);

        assertThrows(AccessDeniedException.class,
                () -> createService().updateVehicleStatus(
                        java.util.UUID.randomUUID(),
                        com.mobility.vehicleservice.enums.VehicleStatus.ACTIVE));

        verifyNoInteractions(vehicleRepository, vehicleMapper,
                vehicleStatusValidator, vehicleEligibilityService);
    }

    @Test
    void adminPassesAuthorizationBeforeVehicleLookup() {
        when(authenticatedDriverProvider.isAdmin()).thenReturn(true);

        org.junit.jupiter.api.Assertions.assertThrows(
                com.mobility.vehicleservice.exception.ResourceNotFoundException.class,
                () -> createService().updateVehicleStatus(
                        java.util.UUID.randomUUID(),
                        com.mobility.vehicleservice.enums.VehicleStatus.ACTIVE));

        verify(vehicleRepository).findById(any());
    }
}
