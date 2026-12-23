package com.carevoyage.coordinator.entity;

import com.carevoyage.common.crypto.EncryptedString;
import com.carevoyage.common.entity.BaseEntity;

import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "internal_notes")
public class InternalNote extends BaseEntity {
    private UUID patientId;
    private UUID authorId;

    @Convert(converter = EncryptedString.class)
    private String body;
}
