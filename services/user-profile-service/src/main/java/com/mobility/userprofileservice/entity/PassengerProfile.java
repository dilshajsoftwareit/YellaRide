package com.mobility.userprofileservice.entity;

import java.time.LocalDate;

import java.time.OffsetDateTime;

import java.util.UUID;

import jakarta.persistence.Column;

import jakarta.persistence.Entity;

import jakarta.persistence.GeneratedValue;

import jakarta.persistence.Id;

import jakarta.persistence.JoinColumn;

import jakarta.persistence.OneToOne;

import jakarta.persistence.PrePersist;

import jakarta.persistence.PreUpdate;

import jakarta.persistence.Table;

import org.hibernate.annotations.UuidGenerator;

@Entity

@Table(name = "passenger_profiles")

public class PassengerProfile {

    @Id

    @GeneratedValue

    @UuidGenerator

    private UUID id;

    @OneToOne

    @JoinColumn(name = "user_id", nullable = false, unique = true)

    private User user;

    @Column(name = "profile_photo_url", length = 500)

    private String profilePhotoUrl;

    @Column(name = "date_of_birth")

    private LocalDate dateOfBirth;

    @Column(name = "gender", length = 30)

    private String gender;

    @Column(name = "created_at", nullable = false, updatable = false)

    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)

    private OffsetDateTime updatedAt;

    public PassengerProfile() {

    }

    @PrePersist

    protected void onCreate() {

        OffsetDateTime now = OffsetDateTime.now();

        createdAt = now;

        updatedAt = now;

    }

    @PreUpdate

    protected void onUpdate() {

        updatedAt = OffsetDateTime.now();

    }

    public UUID getId() {

        return id;

    }

    public void setId(UUID id) {

        this.id = id;

    }

    public User getUser() {

        return user;

    }

    public void setUser(User user) {

        this.user = user;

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

    public OffsetDateTime getUpdatedAt() {

        return updatedAt;

    }

}