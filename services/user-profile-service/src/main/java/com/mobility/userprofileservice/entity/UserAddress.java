package com.mobility.userprofileservice.entity;

import java.math.BigDecimal;

import java.time.OffsetDateTime;

import java.util.UUID;

import jakarta.persistence.Column;

import jakarta.persistence.Entity;

import jakarta.persistence.FetchType;

import jakarta.persistence.GeneratedValue;

import jakarta.persistence.Id;

import jakarta.persistence.JoinColumn;

import jakarta.persistence.ManyToOne;

import jakarta.persistence.PrePersist;

import jakarta.persistence.PreUpdate;

import jakarta.persistence.Table;

import org.hibernate.annotations.UuidGenerator;

@Entity

@Table(name = "user_addresses")

public class UserAddress {

    @Id

    @GeneratedValue

    @UuidGenerator

    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)

    @JoinColumn(name = "user_id", nullable = false)

    private User user;

    @Column(name = "address_label", nullable = false, length = 50)

    private String addressLabel;

    @Column(name = "address_type", nullable = false, length = 30)

    private String addressType;

    @Column(name = "address_line", nullable = false, length = 500)

    private String addressLine;

    @Column(name = "city", length = 100)

    private String city;

    @Column(name = "state", length = 100)

    private String state;

    @Column(name = "postal_code", length = 15)

    private String postalCode;

    @Column(name = "country", nullable = false, length = 100)

    private String country = "India";

    @Column(name = "latitude", precision = 10, scale = 7)

    private BigDecimal latitude;

    @Column(name = "longitude", precision = 10, scale = 7)

    private BigDecimal longitude;

    @Column(name = "is_default", nullable = false)

    private boolean defaultAddress = false;

    @Column(name = "created_at", nullable = false, updatable = false)

    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)

    private OffsetDateTime updatedAt;

    public UserAddress() {

    }

    @PrePersist

    protected void onCreate() {

        OffsetDateTime now = OffsetDateTime.now();

        createdAt = now;

        updatedAt = now;

    }

    @PreUpdate

    protected void onUpdate() {

        updatedAt = OffsetDateTime.now();

    }

    public UUID getId() {

        return id;

    }

    public void setId(UUID id) {

        this.id = id;

    }

    public User getUser() {

        return user;

    }

    public void setUser(User user) {

        this.user = user;

    }

    public String getAddressLabel() {

        return addressLabel;

    }

    public void setAddressLabel(String addressLabel) {

        this.addressLabel = addressLabel;

    }

    public String getAddressType() {

        return addressType;

    }

    public void setAddressType(String addressType) {

        this.addressType = addressType;

    }

    public String getAddressLine() {

        return addressLine;

    }

    public void setAddressLine(String addressLine) {

        this.addressLine = addressLine;

    }

    public String getCity() {

        return city;

    }

    public void setCity(String city) {

        this.city = city;

    }

    public String getState() {

        return state;

    }

    public void setState(String state) {

        this.state = state;

    }

    public String getPostalCode() {

        return postalCode;

    }

    public void setPostalCode(String postalCode) {

        this.postalCode = postalCode;

    }

    public String getCountry() {

        return country;

    }

    public void setCountry(String country) {

        this.country = country;

    }

    public BigDecimal getLatitude() {

        return latitude;

    }

    public void setLatitude(BigDecimal latitude) {

        this.latitude = latitude;

    }

    public BigDecimal getLongitude() {

        return longitude;

    }

    public void setLongitude(BigDecimal longitude) {

        this.longitude = longitude;

    }

    public boolean isDefaultAddress() {

        return defaultAddress;

    }

    public void setDefaultAddress(boolean defaultAddress) {

        this.defaultAddress = defaultAddress;

    }

    public OffsetDateTime getCreatedAt() {

        return createdAt;

    }

    public OffsetDateTime getUpdatedAt() {

        return updatedAt;

    }

}
