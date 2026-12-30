package com.mobility.vehicleservice.repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.mobility.vehicleservice.entity.VehicleDocumentUploadSession;
import com.mobility.vehicleservice.enums.UploadSessionStatus;

import jakarta.persistence.LockModeType;

public interface VehicleDocumentUploadSessionRepository
        extends JpaRepository<VehicleDocumentUploadSession, UUID> {

    Optional<VehicleDocumentUploadSession> findByIdAndDriverId(
            UUID id, UUID driverId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT session
            FROM VehicleDocumentUploadSession session
            WHERE session.id = :id
            """)
    Optional<VehicleDocumentUploadSession> findByIdForUpdate(
            @Param("id") UUID id);

    List<VehicleDocumentUploadSession>
            findAllBySessionStatusAndExpiresAtBefore(
                    UploadSessionStatus status,
                    OffsetDateTime expiresAt);
}
