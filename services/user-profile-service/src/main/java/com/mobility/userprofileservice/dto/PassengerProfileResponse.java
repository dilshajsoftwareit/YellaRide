package com.mobility.userprofileservice.dto;
import java.time.LocalDate; import java.util.UUID;
public record PassengerProfileResponse(UUID id,UUID userId,String profilePhotoUrl,LocalDate dateOfBirth,String gender) {}
