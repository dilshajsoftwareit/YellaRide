package com.mobility.userprofileservice.repository;

import java.util.Optional;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mobility.userprofileservice.entity.PassengerProfile;

public interface PassengerProfileRepository

        extends JpaRepository<PassengerProfile, UUID> {

    Optional<PassengerProfile> findByUserId(UUID userId);

    boolean existsByUserId(UUID userId);

}
