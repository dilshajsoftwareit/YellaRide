package com.mobility.userprofileservice.dto;
import jakarta.validation.constraints.*;
public record RegistrationRequest(@NotBlank @Size(max=120) String fullName,
 @Email @Size(max=254) String email, @NotBlank @Pattern(regexp="^[+0-9][0-9\\- ]{7,19}$") String phoneNumber) {}
