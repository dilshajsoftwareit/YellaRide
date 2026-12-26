package com.mobility.driverservice.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.mobility.driverservice.entity.DriverDocument;
import com.mobility.driverservice.enums.DriverDocumentType;

@Repository
public interface DriverDocumentRepository
        extends JpaRepository<DriverDocument, UUID> {

    List<DriverDocument> findAllByDriverId(UUID driverId);

    Optional<DriverDocument> findByDriverIdAndDocumentType(
            UUID driverId,
            DriverDocumentType documentType);

    boolean existsByDriverIdAndDocumentType(
            UUID driverId,
            DriverDocumentType documentType);

    void deleteByDriverIdAndDocumentType(
            UUID driverId,
            DriverDocumentType documentType);
}