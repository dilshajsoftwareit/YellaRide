package com.mobility.userprofileservice.dto;
import jakarta.validation.constraints.*;
public record UserUpdateRequest(@NotBlank @Size(max=120) String fullName,@Email @Size(max=254) String email) {}
