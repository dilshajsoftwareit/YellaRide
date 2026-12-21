package com.mobility.userprofileservice.dto;
import java.math.BigDecimal; import jakarta.validation.constraints.*;
public record UserAddressRequest(@NotBlank @Pattern(regexp="(?i)HOME|WORK|OTHER") String addressType,
 @NotBlank @Size(max=200) String addressLine1,@Size(max=200) String addressLine2,@Size(max=100) String landmark,
 @NotBlank @Size(max=100) String city,@Size(max=100) String state,@Size(max=12) String postalCode,
 @Size(max=80) String country,@DecimalMin("-90.0") @DecimalMax("90.0") BigDecimal latitude,
 @DecimalMin("-180.0") @DecimalMax("180.0") BigDecimal longitude) {}
