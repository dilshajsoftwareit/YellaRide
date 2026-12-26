
package com.mobility.driverservice.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record UserProfileLookupResponse(
        UUID id,
        String fullName,
        String email,
        String phoneNumber,
        String accountStatus,
        boolean phoneVerified,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
}
