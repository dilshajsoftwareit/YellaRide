

package com.mobility.userprofileservice.mapper;

import org.springframework.stereotype.Component;

import com.mobility.userprofileservice.dto.UserAddressRequest;

import com.mobility.userprofileservice.dto.UserAddressResponse;

import com.mobility.userprofileservice.entity.UserAddress;

@Component

public class UserAddressMapper {

    public UserAddressResponse toResponse(UserAddress address) {

        UserAddressResponse response = new UserAddressResponse();

        response.setId(address.getId());

        response.setUserId(address.getUser().getId());

        response.setAddressLabel(address.getAddressLabel());

        response.setAddressType(address.getAddressType());

        response.setAddressLine(address.getAddressLine());

        response.setCity(address.getCity());

        response.setState(address.getState());

        response.setPostalCode(address.getPostalCode());

        response.setCountry(address.getCountry());

        response.setLatitude(address.getLatitude());

        response.setLongitude(address.getLongitude());

        response.setDefaultAddress(address.isDefaultAddress());

        response.setCreatedAt(address.getCreatedAt());

        response.setUpdatedAt(address.getUpdatedAt());

        return response;

    }

    public void updateEntity(

            UserAddress address,

            UserAddressRequest request) {

        address.setAddressLabel(request.getAddressLabel());

        address.setAddressType(request.getAddressType());

        address.setAddressLine(request.getAddressLine());

        address.setCity(request.getCity());

        address.setState(request.getState());

        address.setPostalCode(request.getPostalCode());

        address.setCountry(request.getCountry());

        address.setLatitude(request.getLatitude());

        address.setLongitude(request.getLongitude());

        address.setDefaultAddress(request.isDefaultAddress());

    }

}
