package com.mobility.userprofileservice.entity;
import java.util.UUID;
import jakarta.persistence.*;
@Entity @Table(name="users", uniqueConstraints={@UniqueConstraint(name="uk_users_phone",columnNames="phone_number"),@UniqueConstraint(name="uk_users_email",columnNames="email")})
public class User extends BaseEntity {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @Column(name="full_name",nullable=false,length=120) private String fullName;
 @Column(length=254) private String email;
 @Column(name="phone_number",nullable=false,length=20) private String phoneNumber;
 @Column(name="account_status",nullable=false,length=20) private String accountStatus="ACTIVE";
 @Column(name="phone_verified",nullable=false) private boolean phoneVerified=false;
 public UUID getId(){return id;} public String getFullName(){return fullName;} public void setFullName(String v){fullName=v;}
 public String getEmail(){return email;} public void setEmail(String v){email=v;}
 public String getPhoneNumber(){return phoneNumber;} public void setPhoneNumber(String v){phoneNumber=v;}
 public String getAccountStatus(){return accountStatus;} public void setAccountStatus(String v){accountStatus=v;}
 public boolean isPhoneVerified(){return phoneVerified;} public void setPhoneVerified(boolean v){phoneVerified=v;}
}
