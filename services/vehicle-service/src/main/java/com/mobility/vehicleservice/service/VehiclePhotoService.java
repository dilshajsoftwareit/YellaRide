package com.mobility.vehicleservice.service;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.web.multipart.MultipartFile;

import com.mobility.vehicleservice.dto.VehicleDocumentResponse;
import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.VehiclePhotoAngle;
import com.mobility.vehicleservice.exception.ResourceNotFoundException;
import com.mobility.vehicleservice.mapper.VehicleDocumentMapper;
import com.mobility.vehicleservice.repository.VehicleDocumentRepository;

@Service
@Transactional
public class VehiclePhotoService {

    private final VehicleDocumentService documentService;
    private final VehicleDocumentRepository documentRepository;
    private final VehicleDocumentMapper documentMapper;

    public VehiclePhotoService(
            VehicleDocumentService documentService,
            VehicleDocumentRepository documentRepository,
            VehicleDocumentMapper documentMapper) {

        this.documentService = documentService;
        this.documentRepository = documentRepository;
        this.documentMapper = documentMapper;
    }

    public VehicleDocumentResponse submitPhoto(
            UUID vehicleId,
            VehiclePhotoAngle photoAngle,
            MultipartFile file) {

        if (vehicleId == null) {
            throw new IllegalArgumentException("Vehicle ID is required.");
        }

        if (photoAngle == null) {
            throw new IllegalArgumentException(
                    "Vehicle photo angle is required.");
        }

        // Reuse existing document validation, private S3 storage,
        // ownership checks and rollback cleanup.
        VehicleDocumentResponse uploaded = documentService.submitDocument(
                vehicleId,
                DocumentType.VEHICLE_PHOTO,
                null,
                null,
                null,
                file);

        VehicleDocument document = documentRepository
                .findById(uploaded.getId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Uploaded vehicle photo was not found."));

        document.setPhotoAngle(photoAngle);

        VehicleDocument saved = documentRepository.saveAndFlush(document);

        return documentMapper.toResponse(saved);
    }
}
