package com.mobility.userprofileservice.dto;
import java.time.OffsetDateTime; import java.util.UUID;
public record UserPreferenceResponse(UUID id,UUID userId,String preferredLanguage,boolean pushNotificationsEnabled,boolean emailNotificationsEnabled,boolean smsNotificationsEnabled,OffsetDateTime createdAt,OffsetDateTime updatedAt) {}
