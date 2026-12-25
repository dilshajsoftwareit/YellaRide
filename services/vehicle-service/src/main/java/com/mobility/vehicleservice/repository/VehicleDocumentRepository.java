
package com.mobility.vehicleservice.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.mobility.vehicleservice.entity.VehicleDocument;
import com.mobility.vehicleservice.enums.DocumentType;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;

import jakarta.persistence.LockModeType;

@Repository
public interface VehicleDocumentRepository
        extends JpaRepository<VehicleDocument, UUID> {

    // Get all documents belonging to a vehicle.
    List<VehicleDocument> findAllByVehicleId(UUID vehicleId);

    // Get documents by vehicle and document type.
    List<VehicleDocument> findAllByVehicleIdAndDocumentType(
            UUID vehicleId,
            DocumentType documentType
    );

    // Find a specific document by its ID and vehicle ID.
    Optional<VehicleDocument> findByIdAndVehicleId(
            UUID id,
            UUID vehicleId
    );

    // Check whether a document number already exists.
    boolean existsByVehicleIdAndDocumentTypeAndDocumentNumber(
            UUID vehicleId,
            DocumentType documentType,
            String documentNumber
    );

    // Get documents by verification status.
    List<VehicleDocument> findAllByVerificationStatus(
            DocumentVerificationStatus verificationStatus
    );

    // Get all documents awaiting verification.
    List<VehicleDocument> findAllByVerificationStatusIn(
            List<DocumentVerificationStatus> statuses
    );

    // Lock a document while processing verification decisions.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM VehicleDocument d WHERE d.id = :documentId")
    Optional<VehicleDocument> findByIdForUpdate(
            @Param("documentId") UUID documentId
    );
}
