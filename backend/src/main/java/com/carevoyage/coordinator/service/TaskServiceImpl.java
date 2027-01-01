package com.carevoyage.coordinator.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TaskView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.TeamMember;
import com.carevoyage.coordinator.entity.AgencyTask;
import com.carevoyage.coordinator.entity.TaskPriority;
import com.carevoyage.coordinator.entity.TaskStatus;
import com.carevoyage.coordinator.entity.TaskType;
import com.carevoyage.coordinator.repository.AgencyTaskRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class TaskServiceImpl implements TaskService {
    private static final String SELECT = """
            SELECT t.*, pu.full_name AS patient_name, pu.phone AS patient_phone, pu.time_zone AS patient_zone, au.full_name AS assignee_name, cu.full_name AS creator_name,
                   (t.status IN ('OPEN', 'IN_PROGRESS') AND t.due_at < now()) AS overdue""";
    private static final String FROM = """
             FROM tasks t LEFT JOIN patient_profiles pp ON pp.id = t.patient_id LEFT JOIN users pu ON pu.id = pp.user_id
            LEFT JOIN users au ON au.id = t.assignee_id LEFT JOIN users cu ON cu.id = t.created_by""";
    private static final String VISIBLE = """
            (t.assignee_id = :user OR t.created_by = :user OR EXISTS (SELECT 1 FROM patient_assignments a
             WHERE a.patient_id = t.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :coordinator))""";

    private final AgencyTaskRepository tasks;
    private final UserRepository users;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final NotificationService notifications;
    private final AuditService audit;
    private final PagedQuery paged;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<TaskView> search(AuthUser me, TaskStatus status, boolean open, boolean overdue, UUID patientId, UUID assigneeId, int page, int size) {
        SqlFilter filter = new SqlFilter().and("t.status = :status", "status", status).and("t.patient_id = :patient", "patient", patientId).and("t.assignee_id = :assignee", "assignee", assigneeId);
        if (open || overdue) {
            filter.and("t.status IN ('OPEN', 'IN_PROGRESS')");
        }
        if (overdue) {
            filter.and("t.due_at < now()");
        }
        if (!me.isAdmin()) {
            filter.and(VISIBLE).param("user", me.id()).param("coordinator", me.coordinatorId());
        }
        return paged.run(SELECT, FROM, filter, "(t.status IN ('DONE', 'CANCELLED')), (t.priority <> 'URGENT'), t.due_at NULLS LAST, array_position(ARRAY['HIGH','NORMAL','LOW'], t.priority::text), t.created_at DESC",
                page, size, TaskServiceImpl::row);
    }

    @Override
    @Transactional
    public TaskView create(AuthUser me, TaskRequest r) {
        if (r.patientId() != null) {
            policy.requirePatientAccess(me, r.patientId());
        }
        AgencyTask t = new AgencyTask();
        t.setCreatedBy(me.id());
        apply(t, r, r.assigneeId() == null ? me.id() : r.assigneeId());
        tasks.saveAndFlush(t);
        audit.record(me, "TASK_CREATED", "task", t.getId(), t.getPatientId(), t.getTitle());
        notifyAssignee(t, me);
        return view(t.getId());
    }

    @Override
    @Transactional
    public TaskView update(AuthUser me, UUID id, TaskRequest r) {
        AgencyTask t = require(me, id);
        States.require(t.getStatus(), TaskStatus.OPEN, TaskStatus.IN_PROGRESS);
        if (r.patientId() != null && !r.patientId().equals(t.getPatientId())) {
            policy.requirePatientAccess(me, r.patientId());
        }
        UUID previous = t.getAssigneeId();
        if (!Objects.equals(t.getDueAt(), r.dueAt())) {
            t.setReminderSentAt(null);
        }
        apply(t, r, r.assigneeId() == null ? previous : r.assigneeId());
        tasks.saveAndFlush(t);
        audit.record(me, "TASK_CHANGED", "task", id, t.getPatientId(), t.getTitle());
        if (!Objects.equals(previous, t.getAssigneeId())) {
            notifyAssignee(t, me);
        }
        return view(id);
    }

    private void apply(AgencyTask t, TaskRequest r, UUID assigneeId) {
        if (assigneeId != null && team().stream().noneMatch(m -> m.userId().equals(assigneeId))) {
            throw ApiException.badRequest("UNKNOWN_ASSIGNEE", "Choose a member of the agency team.");
        }
        t.setPatientId(r.patientId());
        t.setAssigneeId(assigneeId);
        t.setTaskType(r.type());
        t.setTitle(r.title().trim());
        t.setDetail(StringUtils.hasText(r.detail()) ? r.detail().trim() : null);
        t.setPriority(r.priority());
        t.setDueAt(r.dueAt());
    }

    @Override
    @Transactional
    public TaskView changeStatus(AuthUser me, UUID id, TaskStatus status) {
        AgencyTask t = require(me, id);
        t.setStatus(status);
        t.setCompletedAt(status == TaskStatus.DONE ? clock.instant() : null);
        tasks.saveAndFlush(t);
        audit.record(me, "TASK_" + status, "task", id, t.getPatientId(), t.getTitle());
        return view(id);
    }

    @Override
    @Transactional
    public TaskView escalate(AuthUser me, UUID id, String reason) {
        AgencyTask t = require(me, id);
        States.require(t.getStatus(), TaskStatus.OPEN, TaskStatus.IN_PROGRESS);
        if (t.getEscalatedAt() != null) {
            throw ApiException.conflict("ALREADY_ESCALATED", "The administrators already know about this task.");
        }
        t.setPriority(TaskPriority.URGENT);
        t.setEscalatedAt(clock.instant());
        t.setEscalationReason(reason.trim());
        tasks.saveAndFlush(t);
        audit.record(me, "TASK_ESCALATED", "task", id, t.getPatientId(), t.getTitle());
        notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN).stream().filter(u -> !u.getId().equals(me.id())).toList(), NotificationType.STAFF_TASK_ESCALATED, "/coordinator/tasks",
                t.getTitle(), me.fullName());
        return view(id);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TeamMember> team() {
        return Stream.of(RoleCode.AGENCY_COORDINATOR, RoleCode.SUPER_ADMIN).flatMap(role -> users.findActiveByRole(role).stream())
                .map(u -> new TeamMember(u.getId(), u.getFullName(), u.getRole().getCode())).toList();
    }

    @Override
    @Transactional
    public void createForCareTeam(UUID patientId, String key, TaskType type, TaskPriority priority, String title, String detail, Duration dueIn) {
        AgencyTask t = new AgencyTask();
        t.setPatientId(patientId);
        t.setSystemKey(key);
        t.setAssigneeId(careTeam.coordinatorOf(patientId).map(User::getId).orElse(null));
        t.setTaskType(type);
        t.setTitle(title);
        t.setDetail(detail);
        t.setPriority(priority);
        t.setDueAt(clock.instant().plus(dueIn));
        tasks.saveAndFlush(t);
        audit.record(null, "TASK_CREATED", "task", t.getId(), patientId, title);
        notifyAssignee(t, null);
    }

    @Override
    @Transactional
    public void completeForCareTeam(UUID patientId, String key) {
        int closed = jdbc.sql("UPDATE tasks SET status = 'DONE', completed_at = now(), updated_at = now() WHERE patient_id = :patient AND system_key = :key AND status IN ('OPEN', 'IN_PROGRESS')")
                .param("patient", patientId).param("key", key).update();
        if (closed > 0) {
            audit.record(null, "TASK_DONE", "task", null, patientId, "Closed by the platform: " + key);
        }
    }

    private void notifyAssignee(AgencyTask t, AuthUser actor) {
        if (t.getAssigneeId() != null && (actor == null || !t.getAssigneeId().equals(actor.id()))) {
            users.findById(t.getAssigneeId()).ifPresent(u -> notifications.notify(u, NotificationType.STAFF_TASK_ASSIGNED, "/coordinator/tasks", t.getTitle()));
        }
    }

    private AgencyTask require(AuthUser me, UUID id) {
        return tasks.findById(id).filter(t -> me.isAdmin() || me.id().equals(t.getAssigneeId()) || me.id().equals(t.getCreatedBy()) || (t.getPatientId() != null && policy.isAssigned(me, t.getPatientId())))
                .orElseThrow(() -> ApiException.notFound("The task"));
    }

    private TaskView view(UUID id) {
        return jdbc.sql(SELECT + FROM + " WHERE t.id = :id").param("id", id).query(TaskServiceImpl::row).single();
    }

    private static TaskView row(ResultSet rs, int n) throws SQLException {
        return new TaskView(Rows.uuid(rs, "id"), Rows.uuid(rs, "patient_id"), rs.getString("patient_name"), rs.getString("patient_phone"), rs.getString("patient_zone"), Rows.uuid(rs, "assignee_id"),
                rs.getString("assignee_name"), rs.getString("creator_name"), Rows.enumeration(rs, "task_type", TaskType.class), rs.getString("title"), rs.getString("detail"),
                Rows.enumeration(rs, "priority", TaskPriority.class), Rows.enumeration(rs, "status", TaskStatus.class), Rows.instant(rs, "due_at"), rs.getBoolean("overdue"),
                Rows.instant(rs, "completed_at"), Rows.instant(rs, "created_at"), Rows.instant(rs, "escalated_at"), rs.getString("escalation_reason"));
    }
}
