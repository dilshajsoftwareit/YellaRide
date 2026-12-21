package com.mobility.userprofileservice.dto;
import java.time.OffsetDateTime; import java.util.UUID;
public record UserResponse(UUID id,String fullName,String email,String phoneNumber,String accountStatus,boolean phoneVerified,OffsetDateTime createdAt,OffsetDateTime updatedAt) {}
