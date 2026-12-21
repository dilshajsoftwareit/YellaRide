package com.mobility.userprofileservice.entity;
import java.time.LocalDate;
import java.util.UUID;
import jakarta.persistence.*;
@Entity @Table(name="passenger_profiles")
public class PassengerProfile extends BaseEntity {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @OneToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id",nullable=false,unique=true)
 private User user;
 @Column(name="profile_photo_url",length=1000) private String profilePhotoUrl;
 @Column(name="date_of_birth") private LocalDate dateOfBirth;
 @Column(length=30) private String gender;
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User v){user=v;}
 public String getProfilePhotoUrl(){return profilePhotoUrl;} public void setProfilePhotoUrl(String v){profilePhotoUrl=v;}
 public LocalDate getDateOfBirth(){return dateOfBirth;} public void setDateOfBirth(LocalDate v){dateOfBirth=v;}
 public String getGender(){return gender;} public void setGender(String v){gender=v;}
}
