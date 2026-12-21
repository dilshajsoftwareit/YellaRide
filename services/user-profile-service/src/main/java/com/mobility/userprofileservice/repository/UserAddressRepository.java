package com.mobility.userprofileservice.repository;
import java.util.*; import org.springframework.data.jpa.repository.JpaRepository; import com.mobility.userprofileservice.entity.UserAddress;
public interface UserAddressRepository extends JpaRepository<UserAddress,UUID> {
 List<UserAddress> findByUserIdOrderByCreatedAtDesc(UUID userId); Optional<UserAddress> findByIdAndUserId(UUID id,UUID userId);
}
