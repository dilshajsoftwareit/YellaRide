

package com.mobility.userprofileservice.controller;

import java.util.List;

import java.util.UUID;

import org.springframework.http.HttpStatus;

import org.springframework.http.ResponseEntity;

import org.springframework.validation.annotation.Validated;

import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;

import com.mobility.userprofileservice.dto.PassengerRegistrationRequest;

import com.mobility.userprofileservice.dto.PassengerProfileResponse;

import com.mobility.userprofileservice.dto.PassengerProfileUpdateRequest;

import com.mobility.userprofileservice.dto.UserResponse;

import com.mobility.userprofileservice.dto.UserUpdateRequest;

import com.mobility.userprofileservice.dto.UserAddressRequest;

import com.mobility.userprofileservice.dto.UserAddressResponse;

import com.mobility.userprofileservice.dto.UserPreferenceUpdateRequest;

import com.mobility.userprofileservice.dto.UserPreferenceResponse;

import com.mobility.userprofileservice.entity.User;

import com.mobility.userprofileservice.entity.PassengerProfile;

import com.mobility.userprofileservice.mapper.UserMapper;

import com.mobility.userprofileservice.mapper.PassengerProfileMapper;

import com.mobility.userprofileservice.service.UserService;

@RestController

@RequestMapping("/api/v1/users")

@Validated

public class UserController {

    private final UserService userService;

    private final UserMapper userMapper;

    private final PassengerProfileMapper passengerProfileMapper;

    public UserController(

            UserService userService,

            UserMapper userMapper,

            PassengerProfileMapper passengerProfileMapper) {

        this.userService = userService;

        this.userMapper = userMapper;

        this.passengerProfileMapper = passengerProfileMapper;

    }

    // 1. Passenger Registration API

    @PostMapping("/register")

    public ResponseEntity<UserResponse> registerPassenger(

            @Valid @RequestBody PassengerRegistrationRequest request) {

        User savedUser = userService.registerPassenger(

                request.getFullName(),

                request.getEmail(),

                request.getPhoneNumber(),

                request.getPassword()

        );

        return ResponseEntity.status(HttpStatus.CREATED)

                .body(userMapper.toResponse(savedUser));

    }

    // 2. Get User Profile API

    @GetMapping("/{userId}")

    public ResponseEntity<UserResponse> getUserById(

            @PathVariable UUID userId) {

        User user = userService.getUserById(userId);

        return ResponseEntity.ok(userMapper.toResponse(user));

    }

    // 3. Update User Profile API

    // Mobile number cannot be changed after registration.

    @PutMapping("/{userId}")

    public ResponseEntity<UserResponse> updateUser(

            @PathVariable UUID userId,

            @Valid @RequestBody UserUpdateRequest request) {

        User updatedUser = userService.updateUser(

                userId,

                request.getFullName(),

                request.getEmail()

        );

        return ResponseEntity.ok(userMapper.toResponse(updatedUser));

    }

    // 4. Get Passenger Profile API

    @GetMapping("/{userId}/passenger-profile")

    public ResponseEntity<PassengerProfileResponse> getPassengerProfile(

            @PathVariable UUID userId) {

        PassengerProfile profile =

                userService.getPassengerProfile(userId);

        return ResponseEntity.ok(

                passengerProfileMapper.toResponse(profile));

    }

    // 5. Update Passenger Profile API

    @PutMapping("/{userId}/passenger-profile")

    public ResponseEntity<PassengerProfileResponse> updatePassengerProfile(

            @PathVariable UUID userId,

            @Valid @RequestBody PassengerProfileUpdateRequest request) {

        PassengerProfile profile = userService.updatePassengerProfile(

                userId,

                request.getProfilePhotoUrl(),

                request.getDateOfBirth(),

                request.getGender()

        );

        return ResponseEntity.ok(

                passengerProfileMapper.toResponse(profile));

    }

    // 6. Add User Address API

    @PostMapping("/{userId}/addresses")

    public ResponseEntity<UserAddressResponse> addAddress(

            @PathVariable UUID userId,

            @Valid @RequestBody UserAddressRequest request) {

        UserAddressResponse response =

                userService.addAddress(userId, request);

        return ResponseEntity.status(HttpStatus.CREATED)

                .body(response);

    }

    // 7. Get All User Addresses API

    @GetMapping("/{userId}/addresses")

    public ResponseEntity<List<UserAddressResponse>> getAddresses(

            @PathVariable UUID userId) {

        return ResponseEntity.ok(

                userService.getAddresses(userId));

    }

    // 8. Update User Address API

    @PutMapping("/{userId}/addresses/{addressId}")

    public ResponseEntity<UserAddressResponse> updateAddress(

            @PathVariable UUID userId,

            @PathVariable UUID addressId,

            @Valid @RequestBody UserAddressRequest request) {

        UserAddressResponse response =

                userService.updateAddress(userId, addressId, request);

        return ResponseEntity.ok(response);

    }

    // 9. Delete User Address API

    @DeleteMapping("/{userId}/addresses/{addressId}")

    public ResponseEntity<Void> deleteAddress(

            @PathVariable UUID userId,

            @PathVariable UUID addressId) {

        userService.deleteAddress(userId, addressId);

        return ResponseEntity.noContent().build();

    }

    // 10. Get User Preferences API

    @GetMapping("/{userId}/preferences")

    public ResponseEntity<UserPreferenceResponse> getUserPreferences(

            @PathVariable UUID userId) {

        return ResponseEntity.ok(

                userService.getUserPreferences(userId));

    }

    // 11. Update User Preferences API

    @PutMapping("/{userId}/preferences")

    public ResponseEntity<UserPreferenceResponse> updateUserPreferences(

            @PathVariable UUID userId,

            @Valid @RequestBody UserPreferenceUpdateRequest request) {

        return ResponseEntity.ok(

                userService.updateUserPreferences(userId, request));

    }

}
