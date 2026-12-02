

package com.mobility.userprofileservice.dto;

import java.time.LocalDate;

import java.time.OffsetDateTime;

import java.util.UUID;

public class PassengerProfileResponse {

    private UUID id;

    private UUID userId;

    private String profilePhotoUrl;

    private LocalDate dateOfBirth;

    private String gender;

    private OffsetDateTime createdAt;

    private OffsetDateTime updatedAt;

    public PassengerProfileResponse() {

    }

    public UUID getId() {

        return id;

    }

    public void setId(UUID id) {

        this.id = id;

    }

    public UUID getUserId() {

        return userId;

    }

    public void setUserId(UUID userId) {

        this.userId = userId;

    }

    public String getProfilePhotoUrl() {

        return profilePhotoUrl;

    }

    public void setProfilePhotoUrl(String profilePhotoUrl) {

        this.profilePhotoUrl = profilePhotoUrl;

    }

    public LocalDate getDateOfBirth() {

        return dateOfBirth;

    }

    public void setDateOfBirth(LocalDate dateOfBirth) {

        this.dateOfBirth = dateOfBirth;

    }

    public String getGender() {

        return gender;

    }

    public void setGender(String gender) {

        this.gender = gender;

    }

    public OffsetDateTime getCreatedAt() {

        return createdAt;

    }

    public void setCreatedAt(OffsetDateTime createdAt) {

        this.createdAt = createdAt;

    }

    public OffsetDateTime getUpdatedAt() {

        return updatedAt;

    }

    public void setUpdatedAt(OffsetDateTime updatedAt) {

        this.updatedAt = updatedAt;

    }

}
