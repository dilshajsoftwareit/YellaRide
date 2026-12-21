package com.mobility.userprofileservice.controller;

import java.util.*;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import com.mobility.userprofileservice.dto.*;
import com.mobility.userprofileservice.service.UserService;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {
	private final UserService service;

	public UserController(UserService s) {
		service = s;
	}

	@PostMapping("/register")
	public ResponseEntity<UserResponse> register(@Valid @RequestBody RegistrationRequest r) {
		return ResponseEntity.status(HttpStatus.CREATED).body(service.registerPassenger(r));
	}

	@GetMapping("/{userId}")
	public UserResponse get(@PathVariable UUID userId) {
		return service.getUser(userId);
	}

	@GetMapping("/by-phone/{phoneNumber}")
	public ResponseEntity<UserResponse> byPhone(@PathVariable String phoneNumber) {
		return service.findByPhone(phoneNumber).map(ResponseEntity::ok)
				.orElseGet(() -> ResponseEntity.notFound().build());
	}

	@PutMapping("/{userId}")
	public UserResponse update(@PathVariable UUID userId, @Valid @RequestBody UserUpdateRequest r) {
		return service.updateUser(userId, r);
	}

	@GetMapping("/{userId}/passenger-profile")
	public PassengerProfileResponse profile(@PathVariable UUID userId) {
		return service.getProfile(userId);
	}

	@PutMapping("/{userId}/passenger-profile")
	public PassengerProfileResponse updateProfile(@PathVariable UUID userId,
			@Valid @RequestBody PassengerProfileRequest r) {
		return service.updateProfile(userId, r);
	}

	@PostMapping("/{userId}/addresses")
	public ResponseEntity<UserAddressResponse> addAddress(@PathVariable UUID userId,
			@Valid @RequestBody UserAddressRequest r) {
		return ResponseEntity.status(HttpStatus.CREATED).body(service.addAddress(userId, r));
	}

	@GetMapping("/{userId}/addresses")
	public List<UserAddressResponse> addresses(@PathVariable UUID userId) {
		return service.getAddresses(userId);
	}

	@PutMapping("/{userId}/addresses/{addressId}")
	public UserAddressResponse updateAddress(@PathVariable UUID userId, @PathVariable UUID addressId,
			@Valid @RequestBody UserAddressRequest r) {
		return service.updateAddress(userId, addressId, r);
	}

	@DeleteMapping("/{userId}/addresses/{addressId}")
	public ResponseEntity<Void> deleteAddress(@PathVariable UUID userId, @PathVariable UUID addressId) {
		service.deleteAddress(userId, addressId);
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/{userId}/preferences")
	public UserPreferenceResponse preferences(@PathVariable UUID userId) {
		return service.getPreferences(userId);
	}

	@PutMapping("/{userId}/preferences")
	public UserPreferenceResponse updatePreferences(@PathVariable UUID userId,
			@Valid @RequestBody UserPreferenceUpdateRequest r) {
		return service.updatePreferences(userId, r);
	}
}
