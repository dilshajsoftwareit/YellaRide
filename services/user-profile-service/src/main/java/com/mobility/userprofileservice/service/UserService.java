
package com.mobility.userprofileservice.service;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mobility.userprofileservice.entity.User;
import com.mobility.userprofileservice.entity.PassengerProfile;
import com.mobility.userprofileservice.entity.UserPreference;
import com.mobility.userprofileservice.entity.UserAddress;

import com.mobility.userprofileservice.repository.UserRepository;
import com.mobility.userprofileservice.repository.PassengerProfileRepository;
import com.mobility.userprofileservice.repository.UserPreferenceRepository;
import com.mobility.userprofileservice.repository.UserAddressRepository;

import com.mobility.userprofileservice.dto.UserAddressRequest;
import com.mobility.userprofileservice.dto.UserAddressResponse;
import com.mobility.userprofileservice.dto.UserPreferenceUpdateRequest;
import com.mobility.userprofileservice.dto.UserPreferenceResponse;

import com.mobility.userprofileservice.mapper.UserAddressMapper;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PassengerProfileRepository passengerProfileRepository;
    private final UserPreferenceRepository userPreferenceRepository;
    private final UserAddressRepository userAddressRepository;
    private final UserAddressMapper userAddressMapper;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            PassengerProfileRepository passengerProfileRepository,
            UserPreferenceRepository userPreferenceRepository,
            UserAddressRepository userAddressRepository,
            UserAddressMapper userAddressMapper,
            PasswordEncoder passwordEncoder) {

        this.userRepository = userRepository;
        this.passengerProfileRepository = passengerProfileRepository;
        this.userPreferenceRepository = userPreferenceRepository;
        this.userAddressRepository = userAddressRepository;
        this.userAddressMapper = userAddressMapper;
        this.passwordEncoder = passwordEncoder;
    }

    // 1. Passenger Registration

    @Transactional
    public User registerPassenger(
            String fullName,
            String email,
            String phoneNumber,
            String rawPassword) {

        if (fullName == null || fullName.isBlank()) {
            throw new IllegalArgumentException("Full name is required");
        }

        if (phoneNumber == null || phoneNumber.isBlank()) {
            throw new IllegalArgumentException("Mobile number is required");
        }

        if (rawPassword == null || rawPassword.isBlank()) {
            throw new IllegalArgumentException("Password is required");
        }

        if (rawPassword.length() < 8) {
            throw new IllegalArgumentException(
                    "Password must contain at least 8 characters");
        }

        String normalizedEmail = (email == null || email.isBlank())
                ? null : email.trim().toLowerCase(Locale.ROOT);

        String normalizedPhone = phoneNumber.trim();

        if (normalizedEmail != null
&& userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException("Email is already registered");
        }

        if (userRepository.existsByPhoneNumber(normalizedPhone)) {
            throw new IllegalArgumentException(
                    "Phone number is already registered");
        }

        User user = new User();

        user.setFullName(fullName.trim());
        user.setEmail(normalizedEmail);
        user.setPhoneNumber(normalizedPhone);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setAccountStatus("ACTIVE");

        User savedUser = userRepository.save(user);

        PassengerProfile passengerProfile = new PassengerProfile();
        passengerProfile.setUser(savedUser);

        passengerProfileRepository.save(passengerProfile);

        UserPreference userPreference = new UserPreference();
        userPreference.setUser(savedUser);

        userPreferenceRepository.save(userPreference);

        return savedUser;
    }

    // 2. Get User by ID

    @Transactional(readOnly = true)
    public User getUserById(UUID userId) {

        return userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "User not found with ID: " + userId));
    }

    // 3. Update User Profile
    // Mobile number cannot be changed after registration.

    @Transactional
    public User updateUser(
            UUID userId,
            String fullName,
            String email) {

        User user = getUserById(userId);

        if (fullName == null || fullName.isBlank()) {
            throw new IllegalArgumentException("Full name is required");
        }

        String normalizedEmail = (email == null || email.isBlank())
                ? null : email.trim().toLowerCase(Locale.ROOT);

        if (normalizedEmail != null
&& userRepository.existsByEmailIgnoreCaseAndIdNot(
                        normalizedEmail, userId)) {
            throw new IllegalArgumentException("Email is already registered");
        }

        user.setFullName(fullName.trim());
        user.setEmail(normalizedEmail);

        // Do not update the registered phone number.

        return userRepository.save(user);
    }

    // 4. Get Passenger Profile

    @Transactional(readOnly = true)
    public PassengerProfile getPassengerProfile(UUID userId) {

        getUserById(userId);

        return passengerProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Passenger profile not found for User ID: " + userId));
    }

    // 5. Update Passenger Profile

    @Transactional
    public PassengerProfile updatePassengerProfile(
            UUID userId,
            String profilePhotoUrl,
            java.time.LocalDate dateOfBirth,
            String gender) {

        PassengerProfile profile = getPassengerProfile(userId);

        profile.setProfilePhotoUrl(profilePhotoUrl);
        profile.setDateOfBirth(dateOfBirth);
        profile.setGender(gender);

        return passengerProfileRepository.save(profile);
    }

    // 6. Add User Address

    @Transactional
    public UserAddressResponse addAddress(
            UUID userId,
            UserAddressRequest request) {

        User user = getUserById(userId);

        validateAddressType(request.getAddressType());

        UserAddress address = new UserAddress();

        address.setUser(user);

        userAddressMapper.updateEntity(address, request);

        if (request.getCountry() == null || request.getCountry().isBlank()) {
            address.setCountry("India");
        }

        UserAddress savedAddress = userAddressRepository.save(address);

        return userAddressMapper.toResponse(savedAddress);
    }

    // 7. Get All User Addresses

    @Transactional(readOnly = true)
    public List<UserAddressResponse> getAddresses(UUID userId) {

        getUserById(userId);

        return userAddressRepository.findByUserId(userId)
                .stream()
                .map(userAddressMapper::toResponse)
                .collect(Collectors.toList());
    }

    // 8. Update User Address

    @Transactional
    public UserAddressResponse updateAddress(
            UUID userId,
            UUID addressId,
            UserAddressRequest request) {

        validateAddressType(request.getAddressType());

        UserAddress address = userAddressRepository
                .findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Address not found for this user"));

        userAddressMapper.updateEntity(address, request);

        if (request.getCountry() == null || request.getCountry().isBlank()) {
            address.setCountry("India");
        }

        UserAddress updatedAddress = userAddressRepository.save(address);

        return userAddressMapper.toResponse(updatedAddress);
    }

    // 9. Delete User Address

    @Transactional
    public void deleteAddress(UUID userId, UUID addressId) {

        UserAddress address = userAddressRepository
                .findByIdAndUserId(addressId, userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Address not found for this user"));

        userAddressRepository.delete(address);
    }

    // 10. Get User Preferences

    @Transactional(readOnly = true)
    public UserPreferenceResponse getUserPreferences(UUID userId) {

        getUserById(userId);

        UserPreference preference = userPreferenceRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "User preferences not found"));

        return mapPreference(preference);
    }

    // 11. Update User Preferences

    @Transactional
    public UserPreferenceResponse updateUserPreferences(
            UUID userId,
            UserPreferenceUpdateRequest request) {

        getUserById(userId);

        UserPreference preference = userPreferenceRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "User preferences not found"));

        preference.setPreferredLanguage(request.getPreferredLanguage());

        preference.setPushNotificationsEnabled(
                request.isPushNotificationsEnabled());

        preference.setEmailNotificationsEnabled(
                request.isEmailNotificationsEnabled());

        preference.setSmsNotificationsEnabled(
                request.isSmsNotificationsEnabled());

        UserPreference updatedPreference =
                userPreferenceRepository.save(preference);

        return mapPreference(updatedPreference);
    }

    // Map User Preference Entity to Response DTO

    private UserPreferenceResponse mapPreference(
            UserPreference preference) {

        UserPreferenceResponse response = new UserPreferenceResponse();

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

    // Validate Address Type

    private void validateAddressType(String addressType) {

        if (addressType == null
                || !Set.of("HOME", "WORK", "OTHER")
                        .contains(addressType.trim().toUpperCase(Locale.ROOT))) {

            throw new IllegalArgumentException(
                    "Address type must be HOME, WORK or OTHER");
        }
    }
}
