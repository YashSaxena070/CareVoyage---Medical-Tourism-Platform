package com.carevoyage.coordinator.entity;

import com.carevoyage.common.crypto.EncryptedString;
import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** A call, a visit or a message outside the platform. */
@Getter
@Setter
@Entity
@Table(name = "patient_contacts")
public class PatientContact extends BaseEntity {
    private UUID patientId;
    private UUID authorId;

    @Enumerated(EnumType.STRING)
    private ContactChannel channel;
    private boolean fromPatient;

    @Convert(converter = EncryptedString.class)
    private String summary;
    private Instant contactedAt;
}
