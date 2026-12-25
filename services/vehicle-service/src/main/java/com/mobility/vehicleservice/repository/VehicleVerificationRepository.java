
package com.mobility.vehicleservice.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.mobility.vehicleservice.entity.VehicleVerification;
import com.mobility.vehicleservice.enums.DocumentVerificationStatus;

@Repository
public interface VehicleVerificationRepository
        extends JpaRepository<VehicleVerification, UUID> {

    List<VehicleVerification> findAllByDocumentIdOrderByCreatedAtDesc(
            UUID documentId
    );

    Optional<VehicleVerification> findFirstByDocumentIdOrderByCreatedAtDesc(
            UUID documentId
    );

    List<VehicleVerification> findAllByVerificationStatus(
            DocumentVerificationStatus verificationStatus
    );

    List<VehicleVerification> findAllByVerificationSource(
            String verificationSource
    );

    boolean existsByDocumentId(UUID documentId);
}
