

package com.mobility.userprofileservice.mapper;

import org.springframework.stereotype.Component;

import com.mobility.userprofileservice.dto.UserPreferenceResponse;

import com.mobility.userprofileservice.entity.UserPreference;

@Component

public class UserPreferenceMapper {

    public UserPreferenceResponse toResponse(UserPreference preference) {

        if (preference == null) {

            return null;

        }

        UserPreferenceResponse response =

                new UserPreferenceResponse();

        response.setId(preference.getId());

        response.setUserId(preference.getUser().getId());

        response.setPreferredLanguage(preference.getPreferredLanguage());

        response.setPushNotificationsEnabled(

                preference.isPushNotificationsEnabled());

        response.setEmailNotificationsEnabled(

                preference.isEmailNotificationsEnabled());

        response.setSmsNotificationsEnabled(

                preference.isSmsNotificationsEnabled());

        response.setCreatedAt(preference.getCreatedAt());

        response.setUpdatedAt(preference.getUpdatedAt());

        return response;

    }

}
