package com.mobility.userprofileservice.mapper;
import org.springframework.stereotype.Component; import com.mobility.userprofileservice.entity.UserAddress; import com.mobility.userprofileservice.dto.*;
@Component public class UserAddressMapper {
 public void updateEntity(UserAddress a,UserAddressRequest r){
  a.setAddressType(r.addressType().toUpperCase()); a.setAddressLine1(r.addressLine1().trim()); a.setAddressLine2(r.addressLine2());
  a.setLandmark(r.landmark()); a.setCity(r.city().trim()); a.setState(r.state()); a.setPostalCode(r.postalCode());
  a.setCountry(r.country()==null||r.country().isBlank()?"India":r.country().trim()); a.setLatitude(r.latitude()); a.setLongitude(r.longitude());
 }
 public UserAddressResponse toResponse(UserAddress a){return new UserAddressResponse(a.getId(),a.getUser().getId(),a.getAddressType(),a.getAddressLine1(),a.getAddressLine2(),a.getLandmark(),a.getCity(),a.getState(),a.getPostalCode(),a.getCountry(),a.getLatitude(),a.getLongitude(),a.getCreatedAt(),a.getUpdatedAt());}
}
