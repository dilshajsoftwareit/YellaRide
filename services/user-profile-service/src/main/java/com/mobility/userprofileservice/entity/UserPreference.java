package com.mobility.userprofileservice.entity;
import java.util.UUID;
import jakarta.persistence.*;
@Entity @Table(name="user_preferences")
public class UserPreference extends BaseEntity {
 @Id @GeneratedValue(strategy=GenerationType.UUID) private UUID id;
 @OneToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id",nullable=false,unique=true) private User user;
 @Column(name="preferred_language",nullable=false,length=20) private String preferredLanguage="en";
 @Column(name="push_notifications_enabled",nullable=false) private boolean pushNotificationsEnabled=true;
 @Column(name="email_notifications_enabled",nullable=false) private boolean emailNotificationsEnabled=true;
 @Column(name="sms_notifications_enabled",nullable=false) private boolean smsNotificationsEnabled=true;
 public UUID getId(){return id;} public User getUser(){return user;} public void setUser(User v){user=v;}
 public String getPreferredLanguage(){return preferredLanguage;} public void setPreferredLanguage(String v){preferredLanguage=v;}
 public boolean isPushNotificationsEnabled(){return pushNotificationsEnabled;} public void setPushNotificationsEnabled(boolean v){pushNotificationsEnabled=v;}
 public boolean isEmailNotificationsEnabled(){return emailNotificationsEnabled;} public void setEmailNotificationsEnabled(boolean v){emailNotificationsEnabled=v;}
 public boolean isSmsNotificationsEnabled(){return smsNotificationsEnabled;} public void setSmsNotificationsEnabled(boolean v){smsNotificationsEnabled=v;}
}
