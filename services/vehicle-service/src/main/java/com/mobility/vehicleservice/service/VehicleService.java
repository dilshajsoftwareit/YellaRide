package com.mobility.vehicleservice.service;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.vehicleservice.dto.VehicleRequest;
import com.mobility.vehicleservice.dto.VehicleResponse;
import com.mobility.vehicleservice.entity.Vehicle;
import com.mobility.vehicleservice.enums.VehicleStatus;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.exception.VehicleAlreadyExistsException;
import com.mobility.vehicleservice.mapper.VehicleMapper;
import com.mobility.vehicleservice.repository.VehicleRepository;
import com.mobility.vehicleservice.validation.VehicleStatusValidator;

@Service
@Transactional
public class VehicleService {

    private final VehicleRepository vehicleRepository;
    private final VehicleMapper vehicleMapper;
    private final VehicleStatusValidator vehicleStatusValidator;
    private final VehicleEligibilityService vehicleEligibilityService;
    private final com.mobility.vehicleservice.security.AuthenticatedDriverProvider authenticatedDriverProvider;

    public VehicleService(
            VehicleRepository vehicleRepository,
            VehicleMapper vehicleMapper,
            VehicleStatusValidator vehicleStatusValidator,
            VehicleEligibilityService vehicleEligibilityService,
            com.mobility.vehicleservice.security.AuthenticatedDriverProvider authenticatedDriverProvider) {

        this.vehicleRepository = vehicleRepository;
        this.vehicleMapper = vehicleMapper;
        this.vehicleStatusValidator = vehicleStatusValidator;
        this.vehicleEligibilityService = vehicleEligibilityService;
        this.authenticatedDriverProvider = authenticatedDriverProvider;
    }

    public VehicleResponse registerVehicle(VehicleRequest request) {

        UUID authenticatedDriverId = authenticatedDriverProvider.requireDriverId();

        String registration = request.getRegistrationNumber()
                .trim()
                .toUpperCase(Locale.ROOT);

        if (vehicleRepository.existsByRegistrationNumberIgnoreCase(registration)) {
            throw new VehicleAlreadyExistsException(
                    "Vehicle registration number already exists: " + registration
            );
        }

        Vehicle vehicle = vehicleMapper.toEntity(
                request,
                authenticatedDriverId
        );

        vehicle.setRegistrationNumber(registration);
        vehicle.setStatus(VehicleStatus.PENDING);
        vehicle.setOwnerConsentVerified(false);

        Vehicle savedVehicle = vehicleRepository.save(vehicle);

        return vehicleMapper.toResponse(savedVehicle);
    }

    @Transactional(readOnly = true)
    public VehicleResponse getMyVehicle() {

        UUID authenticatedDriverId =
                authenticatedDriverProvider.requireDriverId();

        Vehicle vehicle = vehicleRepository
                .findFirstByDriverIdOrderByCreatedAtDesc(
                        authenticatedDriverId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "No vehicle registered for this driver."));

        return vehicleMapper.toResponse(vehicle);
    }

    @Transactional(readOnly = true)
    public VehicleResponse getVehicleById(UUID id) {

        requireAdminOrOperations();
        Vehicle vehicle = findVehicle(id);
        return vehicleMapper.toResponse(vehicle);
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> getAllVehicles() {

        requireAdminOrOperations();
        return vehicleRepository.findAll()
                .stream()
                .map(vehicleMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> getVehiclesByDriverId(UUID driverId) {

        requireAdminOrOperations();
        return vehicleRepository.findAllByDriverId(driverId)
                .stream()
                .map(vehicleMapper::toResponse)
                .toList();
    }

    public VehicleResponse updateVehicleStatus(
            UUID id,
            VehicleStatus status) {

        requireAdmin();
        if (status == null) {
            throw new IllegalArgumentException(
                    "Vehicle status cannot be null."
            );
        }

        Vehicle vehicle = findVehicle(id);

        vehicleStatusValidator.validateTransition(
                vehicle.getStatus(),
                status
        );

        if (status == VehicleStatus.ACTIVE) {
            vehicleEligibilityService.validateForActivation(vehicle);
        }

        vehicle.setStatus(status);

        Vehicle updatedVehicle = vehicleRepository.save(vehicle);
        return vehicleMapper.toResponse(updatedVehicle);
    }

    private void requireAdminOrOperations() {
        if (!authenticatedDriverProvider.isAdminOrOperations()) {
            throw new AccessDeniedException("Only Admin or Operations users can perform this vehicle operation.");
        }
    }

    private void requireAdmin() {
        if (!authenticatedDriverProvider.isAdmin()) {
            throw new AccessDeniedException("Only Admin users can change vehicle verification status.");
        }
    }

    private Vehicle findVehicle(UUID id) {

        return vehicleRepository.findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Vehicle not found with id: " + id
                        )
                );
    }
}
