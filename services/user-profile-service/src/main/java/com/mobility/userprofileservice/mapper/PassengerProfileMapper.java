

package com.mobility.userprofileservice.mapper;

import org.springframework.stereotype.Component;

import com.mobility.userprofileservice.dto.PassengerProfileResponse;

import com.mobility.userprofileservice.entity.PassengerProfile;

@Component

public class PassengerProfileMapper {

    public PassengerProfileResponse toResponse(PassengerProfile profile) {

        if (profile == null) {

            return null;

        }

        PassengerProfileResponse response =

                new PassengerProfileResponse();

        response.setId(profile.getId());

        response.setUserId(profile.getUser().getId());

        response.setProfilePhotoUrl(profile.getProfilePhotoUrl());

        response.setDateOfBirth(profile.getDateOfBirth());

        response.setGender(profile.getGender());

        response.setCreatedAt(profile.getCreatedAt());

        response.setUpdatedAt(profile.getUpdatedAt());

        return response;

    }

}
