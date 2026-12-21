package com.mobility.userprofileservice.repository;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
import com.mobility.userprofileservice.entity.User;

public interface UserRepository extends JpaRepository<User, UUID> {
	boolean existsByPhoneNumber(String phoneNumber);

	boolean existsByEmailIgnoreCase(String email);

	boolean existsByEmailIgnoreCaseAndIdNot(String email, UUID id);

	Optional<User> findByPhoneNumber(String phoneNumber);
}
