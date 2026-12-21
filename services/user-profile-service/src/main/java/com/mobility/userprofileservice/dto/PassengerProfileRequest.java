package com.mobility.userprofileservice.dto;
import java.time.LocalDate; import jakarta.validation.constraints.*;
public record PassengerProfileRequest(@Size(max=1000) String profilePhotoUrl,@Past LocalDate dateOfBirth,@Size(max=30) String gender) {}
