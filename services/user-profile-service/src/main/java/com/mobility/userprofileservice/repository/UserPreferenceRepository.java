package com.mobility.userprofileservice.repository;
import java.util.*; import org.springframework.data.jpa.repository.JpaRepository; import com.mobility.userprofileservice.entity.UserPreference;
public interface UserPreferenceRepository extends JpaRepository<UserPreference,UUID> { Optional<UserPreference> findByUserId(UUID userId); }
