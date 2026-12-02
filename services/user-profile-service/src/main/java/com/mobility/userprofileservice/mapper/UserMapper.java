package com.mobility.userprofileservice.mapper;

import org.springframework.stereotype.Component;

import com.mobility.userprofileservice.dto.UserResponse;
import com.mobility.userprofileservice.entity.User;

@Component
public class UserMapper {

    public UserResponse toResponse(User user) {

        if (user == null) {
            return null;
        }

        UserResponse response = new UserResponse();

        response.setId(user.getId());
        response.setFullName(user.getFullName());
        response.setEmail(user.getEmail());
        response.setPhoneNumber(user.getPhoneNumber());
        response.setAccountStatus(user.getAccountStatus());
        response.setEmailVerified(user.isEmailVerified());
        response.setPhoneVerified(user.isPhoneVerified());
        response.setCreatedAt(user.getCreatedAt());

        return response;
    }
}