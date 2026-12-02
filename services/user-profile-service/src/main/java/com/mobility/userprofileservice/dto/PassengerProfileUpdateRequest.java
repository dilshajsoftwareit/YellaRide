

package com.mobility.userprofileservice.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.Past;

import jakarta.validation.constraints.Size;

public class PassengerProfileUpdateRequest {

    @Size(max = 500)

    private String profilePhotoUrl;

    @Past(message = "Date of birth must be in the past")

    private LocalDate dateOfBirth;

    @Size(max = 30)

    private String gender;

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

}
