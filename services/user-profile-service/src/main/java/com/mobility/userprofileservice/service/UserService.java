
package com.mobility.userprofileservice.service;

import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.userprofileservice.dto.PassengerProfileRequest;
import com.mobility.userprofileservice.dto.PassengerProfileResponse;
import com.mobility.userprofileservice.dto.RegistrationRequest;
import com.mobility.userprofileservice.dto.UserAddressRequest;
import com.mobility.userprofileservice.dto.UserAddressResponse;
import com.mobility.userprofileservice.dto.UserPreferenceResponse;
import com.mobility.userprofileservice.dto.UserPreferenceUpdateRequest;
import com.mobility.userprofileservice.dto.UserResponse;
import com.mobility.userprofileservice.dto.UserUpdateRequest;
import com.mobility.userprofileservice.entity.PassengerProfile;
import com.mobility.userprofileservice.entity.User;
import com.mobility.userprofileservice.entity.UserAddress;
import com.mobility.userprofileservice.entity.UserPreference;
import com.mobility.userprofileservice.mapper.UserAddressMapper;
import com.mobility.userprofileservice.mapper.UserMapper;
import com.mobility.userprofileservice.repository.PassengerProfileRepository;
import com.mobility.userprofileservice.repository.UserAddressRepository;
import com.mobility.userprofileservice.repository.UserPreferenceRepository;
import com.mobility.userprofileservice.repository.UserRepository;

@Service
public class UserService {

    private final UserRepository users;
    private final PassengerProfileRepository profiles;
    private final UserPreferenceRepository preferences;
    private final UserAddressRepository addresses;
    private final UserMapper userMapper;
    private final UserAddressMapper addressMapper;

    public UserService(
            UserRepository users,
            PassengerProfileRepository profiles,
            UserPreferenceRepository preferences,
            UserAddressRepository addresses,
            UserMapper userMapper,
            UserAddressMapper addressMapper) {

        this.users = users;
        this.profiles = profiles;
        this.preferences = preferences;
        this.addresses = addresses;
        this.userMapper = userMapper;
        this.addressMapper = addressMapper;
    }

    @Transactional
    public UserResponse registerPassenger(RegistrationRequest request) {

        String phone = normalizePhoneNumber(request.phoneNumber());

        String email = request.email() == null || request.email().isBlank()
                ? null
                : request.email().trim().toLowerCase(Locale.ROOT);

        if (users.existsByPhoneNumber(phone)) {
            throw new IllegalArgumentException("Phone number is already registered");
        }

        if (email != null && users.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("Email is already registered");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        user.setPhoneNumber(phone);

        // OTP verification remains the responsibility of the authentication workflow.
        user.setAccountStatus("ACTIVE");
        user.setPhoneVerified(false);

        // Flush INSERT so Hibernate populates timestamp fields before mapping.
        User savedUser = users.saveAndFlush(user);

        PassengerProfile profile = new PassengerProfile();
        profile.setUser(savedUser);
        profiles.save(profile);

        UserPreference preference = new UserPreference();
        preference.setUser(savedUser);
        preferences.save(preference);

        return userMapper.toResponse(savedUser);
    }

    @Transactional(readOnly = true)
    public UserResponse getUser(UUID id) {
        return userMapper.toResponse(requireUser(id));
    }

    @Transactional(readOnly = true)
    public Optional<UserResponse> findByPhone(String phone) {

        String normalizedPhone = normalizePhoneNumber(phone);

        return users.findByPhoneNumber(normalizedPhone)
                .map(userMapper::toResponse);
    }

    @Transactional
    public UserResponse updateUser(UUID id, UserUpdateRequest request) {

        User user = requireUser(id);

        String email = request.email() == null || request.email().isBlank()
                ? null
                : request.email().trim().toLowerCase(Locale.ROOT);

        if (email != null && users.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new IllegalArgumentException("Email is already registered");
        }

        user.setFullName(request.fullName().trim());
        user.setEmail(email);

        // Flush UPDATE before mapping the response.
        User updatedUser = users.saveAndFlush(user);

        return userMapper.toResponse(updatedUser);
    }

    @Transactional(readOnly = true)
    public PassengerProfileResponse getProfile(UUID id) {

        requireUser(id);

        PassengerProfile profile = profiles.findByUserId(id)
                .orElseThrow(() -> new NoSuchElementException(
                        "Passenger profile not found for User ID: " + id));

        return profileResponse(profile);
    }

    @Transactional
    public PassengerProfileResponse updateProfile(
            UUID id,
            PassengerProfileRequest request) {

        requireUser(id);

        PassengerProfile profile = profiles.findByUserId(id)
                .orElseThrow(() -> new NoSuchElementException(
                        "Passenger profile not found for User ID: " + id));

        profile.setProfilePhotoUrl(request.profilePhotoUrl());
        profile.setDateOfBirth(request.dateOfBirth());
        profile.setGender(request.gender());

        return profileResponse(profiles.save(profile));
    }

    @Transactional
    public UserAddressResponse addAddress(UUID id, UserAddressRequest request) {

        User user = requireUser(id);

        validateAddressType(request.addressType());

        UserAddress address = new UserAddress();
        address.setUser(user);

        addressMapper.updateEntity(address, request);

        UserAddress savedAddress = addresses.saveAndFlush(address);

        return addressMapper.toResponse(savedAddress);
    }

    @Transactional(readOnly = true)
    public List<UserAddressResponse> getAddresses(UUID id) {

        requireUser(id);

        return addresses.findByUserIdOrderByCreatedAtDesc(id)
                .stream()
                .map(addressMapper::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public UserAddressResponse updateAddress(
            UUID id,
            UUID addressId,
            UserAddressRequest request) {

        validateAddressType(request.addressType());

        UserAddress address = addresses.findByIdAndUserId(addressId, id)
                .orElseThrow(() -> new NoSuchElementException(
                        "Address not found for this user"));

        addressMapper.updateEntity(address, request);

        UserAddress updatedAddress = addresses.saveAndFlush(address);

        return addressMapper.toResponse(updatedAddress);
    }

    @Transactional
    public void deleteAddress(UUID id, UUID addressId) {

        UserAddress address = addresses.findByIdAndUserId(addressId, id)
                .orElseThrow(() -> new NoSuchElementException(
                        "Address not found for this user"));

        addresses.delete(address);
    }

    @Transactional(readOnly = true)
    public UserPreferenceResponse getPreferences(UUID id) {

        requireUser(id);

        UserPreference preference = preferences.findByUserId(id)
                .orElseThrow(() -> new NoSuchElementException(
                        "User preferences not found"));

        return preferenceResponse(preference);
    }

    @Transactional
    public UserPreferenceResponse updatePreferences(
            UUID id,
            UserPreferenceUpdateRequest request) {

        requireUser(id);

        UserPreference preference = preferences.findByUserId(id)
                .orElseThrow(() -> new NoSuchElementException(
                        "User preferences not found"));

        preference.setPreferredLanguage(request.preferredLanguage());
        preference.setPushNotificationsEnabled(request.pushNotificationsEnabled());
        preference.setEmailNotificationsEnabled(request.emailNotificationsEnabled());
        preference.setSmsNotificationsEnabled(request.smsNotificationsEnabled());

        // Flush UPDATE before mapping the response.
        UserPreference updatedPreference = preferences.saveAndFlush(preference);

        return preferenceResponse(updatedPreference);
    }

    private String normalizePhoneNumber(String phoneNumber) {

        if (phoneNumber == null || phoneNumber.isBlank()) {
            throw new IllegalArgumentException("Phone number is required");
        }

        String normalized = phoneNumber.strip()
                .replaceAll("[\\s-]", "");

        boolean valid = normalized.matches("(\\+[0-9]{7,19}|[0-9]{8,20})");

        if (!valid) {
            throw new IllegalArgumentException("Invalid phone number format");
        }

        return normalized;
    }

    private User requireUser(UUID id) {

        return users.findById(id)
                .orElseThrow(() -> new NoSuchElementException(
                        "User not found with ID: " + id));
    }

    private void validateAddressType(String type) {

        if (type == null
                || !Set.of("HOME", "WORK", "OTHER")
                        .contains(type.trim().toUpperCase(Locale.ROOT))) {

            throw new IllegalArgumentException(
                    "Address type must be HOME, WORK or OTHER");
        }
    }

    private PassengerProfileResponse profileResponse(PassengerProfile profile) {

        return new PassengerProfileResponse(
                profile.getId(),
                profile.getUser().getId(),
                profile.getProfilePhotoUrl(),
                profile.getDateOfBirth(),
                profile.getGender());
    }

    private UserPreferenceResponse preferenceResponse(UserPreference preference) {

        return new UserPreferenceResponse(
                preference.getId(),
                preference.getUser().getId(),
                preference.getPreferredLanguage(),
                preference.isPushNotificationsEnabled(),
                preference.isEmailNotificationsEnabled(),
                preference.isSmsNotificationsEnabled(),
                preference.getCreatedAt(),
                preference.getUpdatedAt());
    }
}
