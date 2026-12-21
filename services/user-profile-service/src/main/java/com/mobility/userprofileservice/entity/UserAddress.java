package com.mobility.userprofileservice.entity;
import java.util.UUID;
import jakarta.persistence.*;
@Entity @Table(name="user_addresses", indexes=@Index(name="idx_user_addresses_user",columnList="user_id"))
public class UserAddress extends BaseEntity {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id",nullable=false) private User user;
 @Column(name="address_type",nullable=false,length=10) private String addressType;
 @Column(name="address_line1",nullable=false,length=200) private String addressLine1;
 @Column(name="address_line2",length=200) private String addressLine2;
 @Column(length=100) private String landmark;
 @Column(nullable=false,length=100) private String city;
 @Column(length=100) private String state;
 @Column(name="postal_code",length=12) private String postalCode;
 @Column(nullable=false,length=80) private String country="India";
 @Column(precision=10,scale=7) private java.math.BigDecimal latitude;
 @Column(precision=10,scale=7) private java.math.BigDecimal longitude;
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User v){user=v;}
 public String getAddressType(){return addressType;} public void setAddressType(String v){addressType=v;}
 public String getAddressLine1(){return addressLine1;} public void setAddressLine1(String v){addressLine1=v;}
 public String getAddressLine2(){return addressLine2;} public void setAddressLine2(String v){addressLine2=v;}
 public String getLandmark(){return landmark;} public void setLandmark(String v){landmark=v;}
 public String getCity(){return city;} public void setCity(String v){city=v;}
 public String getState(){return state;} public void setState(String v){state=v;}
 public String getPostalCode(){return postalCode;} public void setPostalCode(String v){postalCode=v;}
 public String getCountry(){return country;} public void setCountry(String v){country=v;}
 public java.math.BigDecimal getLatitude(){return latitude;} public void setLatitude(java.math.BigDecimal v){latitude=v;}
 public java.math.BigDecimal getLongitude(){return longitude;} public void setLongitude(java.math.BigDecimal v){longitude=v;}
}
