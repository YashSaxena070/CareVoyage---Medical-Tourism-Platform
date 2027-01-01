package com.carevoyage.coordinator.entity;

import com.carevoyage.common.entity.BaseEntity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
@Entity
@Table(name = "tasks")
public class AgencyTask extends BaseEntity {
    private UUID patientId;
    private UUID assigneeId;
    private UUID createdBy;

    @Enumerated(EnumType.STRING)
    private TaskType taskType;
    private String title;
    private String detail;
    /** Set for tasks created by the platform, so that it can close them when the work is done. */
    private String systemKey;

    @Enumerated(EnumType.STRING)
    private TaskPriority priority;

    @Enumerated(EnumType.STRING)
    private TaskStatus status = TaskStatus.OPEN;
    private Instant dueAt;
    private Instant completedAt;
    private Instant reminderSentAt;
    private Instant escalatedAt;
    private String escalationReason;
}
