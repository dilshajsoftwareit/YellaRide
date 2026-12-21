package com.mobility.userprofileservice.dto;
import jakarta.validation.constraints.*;
public record UserPreferenceUpdateRequest(@NotBlank @Size(max=20) String preferredLanguage,boolean pushNotificationsEnabled,boolean emailNotificationsEnabled,boolean smsNotificationsEnabled) {}
