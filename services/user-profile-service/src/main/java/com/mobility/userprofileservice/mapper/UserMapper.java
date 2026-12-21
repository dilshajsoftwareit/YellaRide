package com.mobility.userprofileservice.mapper;
import org.springframework.stereotype.Component; import com.mobility.userprofileservice.entity.User; import com.mobility.userprofileservice.dto.UserResponse;
@Component public class UserMapper {
 public UserResponse toResponse(User u){return new UserResponse(u.getId(),u.getFullName(),u.getEmail(),u.getPhoneNumber(),u.getAccountStatus(),u.isPhoneVerified(),u.getCreatedAt(),u.getUpdatedAt());}
}
