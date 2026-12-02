
package com.mobility.userprofileservice.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public class UserPreferenceResponse {

    private UUID id;
    private UUID userId;
    private String preferredLanguage;
    private boolean pushNotificationsEnabled;
    private boolean emailNotificationsEnabled;
    private boolean smsNotificationsEnabled;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public String getPreferredLanguage() { return preferredLanguage; }
    public void setPreferredLanguage(String value) { this.preferredLanguage = value; }

    public boolean isPushNotificationsEnabled() { return pushNotificationsEnabled; }
    public void setPushNotificationsEnabled(boolean value) { this.pushNotificationsEnabled = value; }

    public boolean isEmailNotificationsEnabled() { return emailNotificationsEnabled; }
    public void setEmailNotificationsEnabled(boolean value) { this.emailNotificationsEnabled = value; }

    public boolean isSmsNotificationsEnabled() { return smsNotificationsEnabled; }
    public void setSmsNotificationsEnabled(boolean value) { this.smsNotificationsEnabled = value; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime value) { this.createdAt = value; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime value) { this.updatedAt = value; }
}
