package com.carevoyage.coordinator.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TeamMember;
import com.carevoyage.coordinator.entity.TaskPriority;
import com.carevoyage.coordinator.entity.TaskStatus;
import com.carevoyage.coordinator.entity.TaskType;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

public interface TaskService {
    /** Coordinators see tasks assigned to them, created by them or about their patients. */
    PageResponse<TaskView> search(AuthUser me, TaskStatus status, boolean open, boolean overdue, UUID patientId, UUID assigneeId, int page, int size);

    TaskView create(AuthUser me, TaskRequest request);

    TaskView update(AuthUser me, UUID id, TaskRequest request);

    TaskView changeStatus(AuthUser me, UUID id, TaskStatus status);

    /** Tells the administrators about an urgent operational problem. */
    TaskView escalate(AuthUser me, UUID id, String reason);

    List<TeamMember> team();

    /** Work that follows from an event. It goes to the patient's coordinator. The key lets {@link #completeForCareTeam} close it later. */
    void createForCareTeam(UUID patientId, String key, TaskType type, TaskPriority priority, String title, String detail, Duration dueIn);

    void completeForCareTeam(UUID patientId, String key);
}
