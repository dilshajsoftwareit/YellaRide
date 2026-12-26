
package com.mobility.userprofileservice.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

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

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository users;

    @Mock
    private PassengerProfileRepository profiles;

    @Mock
    private UserPreferenceRepository preferences;

    @Mock
    private UserAddressRepository addresses;

    private UserService userService;

    private final UUID userId = UUID.randomUUID();
    private final UUID addressId = UUID.randomUUID();

    private User user;

    @BeforeEach
    void setUp() {
        userService = new UserService(
                users,
                profiles,
                preferences,
                addresses,
                new UserMapper(),
                new UserAddressMapper()
        );

        user = new User();
        user.setFullName("Test Passenger");
        user.setEmail("test@example.com");
        user.setPhoneNumber("+919000000001");
        user.setAccountStatus("ACTIVE");
        user.setPhoneVerified(false);
    }

    // -------------------------------------------------
    // USER REGISTRATION
    // -------------------------------------------------

    @Test
    void registerPassengerSuccessfully() {

        RegistrationRequest request = new RegistrationRequest(
                " Test Passenger ",
                "TEST@EXAMPLE.COM",
                "+91 90000-00001"
        );

        when(users.existsByPhoneNumber("+919000000001")).thenReturn(false);
        when(users.existsByEmailIgnoreCase("test@example.com")).thenReturn(false);
        when(users.saveAndFlush(any(User.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        UserResponse response = userService.registerPassenger(request);

        assertEquals("Test Passenger", response.fullName());
        assertEquals("test@example.com", response.email());
        assertEquals("+919000000001", response.phoneNumber());
        assertEquals("ACTIVE", response.accountStatus());
        assertFalse(response.phoneVerified());

        verify(users).saveAndFlush(any(User.class));
        verify(profiles).save(any(PassengerProfile.class));
        verify(preferences).save(any(UserPreference.class));
    }

    @Test
    void registerPassengerRejectsDuplicatePhone() {

        RegistrationRequest request = new RegistrationRequest(
                "Test Passenger",
                "test@example.com",
                "+919000000001"
        );

        when(users.existsByPhoneNumber("+919000000001")).thenReturn(true);

        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> userService.registerPassenger(request)
        );

        assertEquals("Phone number is already registered", exception.getMessage());

        verify(users, never()).saveAndFlush(any(User.class));
    }

    @Test
    void registerPassengerRejectsDuplicateEmail() {

        RegistrationRequest request = new RegistrationRequest(
                "Test Passenger",
                "test@example.com",
                "+919000000001"
        );

        when(users.existsByPhoneNumber("+919000000001")).thenReturn(false);
        when(users.existsByEmailIgnoreCase("test@example.com")).thenReturn(true);

        IllegalArgumentException exception = assertThrows(
                IllegalArgumentException.class,
                () -> userService.registerPassenger(request)
        );

        assertEquals("Email is already registered", exception.getMessage());

        verify(users, never()).saveAndFlush(any(User.class));
    }

    // -------------------------------------------------
    // USER RETRIEVAL
    // -------------------------------------------------

    @Test
    void getUserSuccessfully() {

        when(users.findById(userId)).thenReturn(Optional.of(user));

        UserResponse response = userService.getUser(userId);

        assertEquals("Test Passenger", response.fullName());
        assertEquals("test@example.com", response.email());
    }

    @Test
    void getUserThrowsExceptionWhenUserDoesNotExist() {

        when(users.findById(userId)).thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> userService.getUser(userId)
        );
    }

    @Test
    void findUserByPhoneSuccessfully() {

        when(users.findByPhoneNumber("+919000000001"))
                .thenReturn(Optional.of(user));

        Optional<UserResponse> response =
                userService.findByPhone("+91 90000-00001");

        assertTrue(response.isPresent());
        assertEquals("Test Passenger", response.get().fullName());
    }

    @Test
    void findUserByPhoneReturnsEmptyWhenNotFound() {

        when(users.findByPhoneNumber("+919000000001"))
                .thenReturn(Optional.empty());

        Optional<UserResponse> response =
                userService.findByPhone("+919000000001");

        assertTrue(response.isEmpty());
    }

    // -------------------------------------------------
    // USER UPDATE
    // -------------------------------------------------

    @Test
    void updateUserSuccessfully() {

        UserUpdateRequest request = new UserUpdateRequest(
                "Updated Passenger",
                "UPDATED@EXAMPLE.COM"
        );

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(users.existsByEmailIgnoreCaseAndIdNot(
                "updated@example.com", userId
        )).thenReturn(false);

        when(users.saveAndFlush(any(User.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        UserResponse response = userService.updateUser(userId, request);

        assertEquals("Updated Passenger", response.fullName());
        assertEquals("updated@example.com", response.email());

        verify(users).saveAndFlush(user);
    }

    @Test
    void updateUserRejectsDuplicateEmail() {

        UserUpdateRequest request = new UserUpdateRequest(
                "Updated Passenger",
                "existing@example.com"
        );

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(users.existsByEmailIgnoreCaseAndIdNot(
                "existing@example.com", userId
        )).thenReturn(true);

        assertThrows(
                IllegalArgumentException.class,
                () -> userService.updateUser(userId, request)
        );

        verify(users, never()).saveAndFlush(any(User.class));
    }

    // -------------------------------------------------
    // PASSENGER PROFILE
    // -------------------------------------------------

    @Test
    void getPassengerProfileSuccessfully() {

        PassengerProfile profile = new PassengerProfile();
        profile.setUser(user);
        profile.setGender("Male");

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(profiles.findByUserId(userId))
                .thenReturn(Optional.of(profile));

        PassengerProfileResponse response =
                userService.getProfile(userId);

        assertEquals("Male", response.gender());
    }

    @Test
    void getPassengerProfileThrowsWhenProfileDoesNotExist() {

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(profiles.findByUserId(userId))
                .thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> userService.getProfile(userId)
        );
    }

    @Test
    void updatePassengerProfileSuccessfully() {

        PassengerProfile profile = new PassengerProfile();
        profile.setUser(user);

        PassengerProfileRequest request =
                new PassengerProfileRequest(
                        "https://example.com/photo.jpg",
                        null,
                        "Male"
                );

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(profiles.findByUserId(userId))
                .thenReturn(Optional.of(profile));
        when(profiles.save(profile)).thenReturn(profile);

        PassengerProfileResponse response =
                userService.updateProfile(userId, request);

        assertEquals("Male", response.gender());
        assertEquals(
                "https://example.com/photo.jpg",
                response.profilePhotoUrl()
        );

        verify(profiles).save(profile);
    }

    // -------------------------------------------------
    // ADDRESS MANAGEMENT
    // -------------------------------------------------

    private UserAddressRequest addressRequest() {
        return new UserAddressRequest(
                "HOME",
                "  Main Street  ",
                "Apartment 101",
                "Near Park",
                "  Visakhapatnam  ",
                "Andhra Pradesh",
                "530001",
                null,
                null,
                null
        );
    }

    @Test
    void addAddressSuccessfully() {

        when(users.findById(userId)).thenReturn(Optional.of(user));

        when(addresses.saveAndFlush(any(UserAddress.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        UserAddressResponse response =
                userService.addAddress(userId, addressRequest());

        assertEquals("HOME", response.addressType());
        assertEquals("Main Street", response.addressLine1());
        assertEquals("Visakhapatnam", response.city());
        assertEquals("India", response.country());

        verify(addresses).saveAndFlush(any(UserAddress.class));
    }

    @Test
    void addAddressRejectsInvalidAddressType() {

        when(users.findById(userId)).thenReturn(Optional.of(user));

        UserAddressRequest request = new UserAddressRequest(
                "OFFICE",
                "Main Street",
                null,
                null,
                "Visakhapatnam",
                null,
                null,
                null,
                null,
                null
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> userService.addAddress(userId, request)
        );

        verify(addresses, never()).saveAndFlush(any(UserAddress.class));
    }

    @Test
    void getAddressesSuccessfully() {

        UserAddress address = new UserAddress();
        address.setUser(user);
        address.setAddressType("HOME");
        address.setAddressLine1("Main Street");
        address.setCity("Visakhapatnam");

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(addresses.findByUserIdOrderByCreatedAtDesc(userId))
                .thenReturn(List.of(address));

        List<UserAddressResponse> response =
                userService.getAddresses(userId);

        assertEquals(1, response.size());
        assertEquals("HOME", response.get(0).addressType());
    }

    @Test
    void updateAddressSuccessfully() {

        UserAddress address = new UserAddress();
        address.setUser(user);

        when(addresses.findByIdAndUserId(addressId, userId))
                .thenReturn(Optional.of(address));

        when(addresses.saveAndFlush(address)).thenReturn(address);

        UserAddressResponse response =
                userService.updateAddress(
                        userId,
                        addressId,
                        addressRequest()
                );

        assertEquals("HOME", response.addressType());
        assertEquals("Main Street", response.addressLine1());

        verify(addresses).saveAndFlush(address);
    }

    @Test
    void updateAddressThrowsWhenAddressDoesNotExist() {

        when(addresses.findByIdAndUserId(addressId, userId))
                .thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> userService.updateAddress(
                        userId,
                        addressId,
                        addressRequest()
                )
        );
    }

    @Test
    void deleteAddressSuccessfully() {

        UserAddress address = new UserAddress();
        address.setUser(user);

        when(addresses.findByIdAndUserId(addressId, userId))
                .thenReturn(Optional.of(address));

        assertDoesNotThrow(
                () -> userService.deleteAddress(userId, addressId)
        );

        verify(addresses).delete(address);
    }

    @Test
    void deleteAddressThrowsWhenAddressDoesNotExist() {

        when(addresses.findByIdAndUserId(addressId, userId))
                .thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> userService.deleteAddress(userId, addressId)
        );

        verify(addresses, never()).delete(any(UserAddress.class));
    }

    // -------------------------------------------------
    // USER PREFERENCES
    // -------------------------------------------------

    private UserPreference preference() {
        UserPreference preference = new UserPreference();
        preference.setUser(user);
        preference.setPreferredLanguage("en");
        preference.setPushNotificationsEnabled(true);
        preference.setEmailNotificationsEnabled(true);
        preference.setSmsNotificationsEnabled(true);
        return preference;
    }

    @Test
    void getPreferencesSuccessfully() {

        UserPreference preference = preference();

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(preferences.findByUserId(userId))
                .thenReturn(Optional.of(preference));

        UserPreferenceResponse response =
                userService.getPreferences(userId);

        assertEquals("en", response.preferredLanguage());
        assertTrue(response.pushNotificationsEnabled());
        assertTrue(response.emailNotificationsEnabled());
        assertTrue(response.smsNotificationsEnabled());
    }

    @Test
    void updatePreferencesSuccessfully() {

        UserPreference preference = preference();

        UserPreferenceUpdateRequest request =
                new UserPreferenceUpdateRequest(
                        "te",
                        false,
                        true,
                        false
                );

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(preferences.findByUserId(userId))
                .thenReturn(Optional.of(preference));

        when(preferences.saveAndFlush(preference))
                .thenReturn(preference);

        UserPreferenceResponse response =
                userService.updatePreferences(userId, request);

        assertEquals("te", response.preferredLanguage());
        assertFalse(response.pushNotificationsEnabled());
        assertTrue(response.emailNotificationsEnabled());
        assertFalse(response.smsNotificationsEnabled());

        verify(preferences).saveAndFlush(preference);
    }

    @Test
    void updatePreferencesThrowsWhenPreferencesDoNotExist() {

        UserPreferenceUpdateRequest request =
                new UserPreferenceUpdateRequest(
                        "en",
                        true,
                        true,
                        true
                );

        when(users.findById(userId)).thenReturn(Optional.of(user));
        when(preferences.findByUserId(userId))
                .thenReturn(Optional.empty());

        assertThrows(
                NoSuchElementException.class,
                () -> userService.updatePreferences(userId, request)
        );

        verify(preferences, never())
                .saveAndFlush(any(UserPreference.class));
    }
}
