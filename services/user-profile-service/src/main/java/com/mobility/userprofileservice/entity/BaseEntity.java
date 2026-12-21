package com.mobility.userprofileservice.entity;
import java.time.OffsetDateTime;
import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
@MappedSuperclass
public abstract class BaseEntity {
 @CreationTimestamp @Column(name="created_at", nullable=false, updatable=false)
 private OffsetDateTime createdAt;
 @UpdateTimestamp @Column(name="updated_at", nullable=false)
 private OffsetDateTime updatedAt;
 public OffsetDateTime getCreatedAt(){return createdAt;}
 public OffsetDateTime getUpdatedAt(){return updatedAt;}
}
