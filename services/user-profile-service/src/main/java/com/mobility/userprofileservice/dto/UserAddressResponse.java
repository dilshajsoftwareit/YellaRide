package com.mobility.userprofileservice.dto;
import java.math.BigDecimal; import java.time.OffsetDateTime; import java.util.UUID;
public record UserAddressResponse(UUID id,UUID userId,String addressType,String addressLine1,String addressLine2,String landmark,String city,String state,String postalCode,String country,BigDecimal latitude,BigDecimal longitude,OffsetDateTime createdAt,OffsetDateTime updatedAt) {}
