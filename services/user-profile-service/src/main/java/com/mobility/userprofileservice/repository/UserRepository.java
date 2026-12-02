

package com.mobility.userprofileservice.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.stereotype.Repository;

import com.mobility.userprofileservice.entity.User;

@Repository

public interface UserRepository extends JpaRepository<User, UUID> {

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByPhoneNumber(String phoneNumber);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, UUID userId);

    boolean existsByPhoneNumberAndIdNot(String phoneNumber, UUID userId);

}
