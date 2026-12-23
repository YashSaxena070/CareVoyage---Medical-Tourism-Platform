package com.carevoyage.user.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.auth.service.OneTimeCodeService;
import com.carevoyage.auth.service.TokenService;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.security.AuthUserLoader;
import com.carevoyage.common.util.Ids;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.user.dto.UserDtos.CreateStaffRequest;
import com.carevoyage.user.dto.UserDtos.PermissionView;
import com.carevoyage.user.dto.UserDtos.RoleMatrix;
import com.carevoyage.user.dto.UserDtos.RoleView;
import com.carevoyage.user.dto.UserDtos.StatusRequest;
import com.carevoyage.user.dto.UserDtos.UserView;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;
import com.carevoyage.user.repository.RoleRepository;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {
    /** Removing these from SUPER_ADMIN would lock everyone out of administration. */
    private static final Set<String> PROTECTED = Set.of("user.manage", "settings.manage", "audit.read");

    /**
     * The most a role can ever have. An administrator can switch these off and on again, but nothing else:
     * clinical work belongs to doctors alone, and patients and travel partners never receive staff permissions.
     */
    private static final Map<RoleCode, Set<String>> AVAILABLE = Map.of(
            RoleCode.PATIENT, Set.of("patient.self"),
            RoleCode.TRAVEL_PARTNER, Set.of("travel.fulfil"),
            RoleCode.HOSPITAL_ADMIN, Set.of("inquiry.hospital", "hospital.manage", "doctor.manage", "consultation.propose", "quotation.write"),
            RoleCode.DOCTOR, Set.of("inquiry.clinical", "consultation.propose", "consultation.conduct", "quotation.confirm", "followup.manage"),
            RoleCode.AGENCY_COORDINATOR, Set.of("patient.read", "verification.review", "inquiry.triage", "followup.manage", "task.manage", "message.agency",
                    "lead.manage", "travel.manage", "invoice.manage", "ai.assist"),
            RoleCode.SUPER_ADMIN, Set.of("patient.read", "patient.assign", "verification.review", "inquiry.triage", "hospital.manage", "hospital.approve",
                    "doctor.manage", "doctor.approve", "quotation.write", "followup.manage", "task.manage", "message.agency", "lead.manage", "travel.manage",
                    "invoice.manage", "refund.approve", "treatment.manage", "user.manage", "settings.manage", "analytics.read", "audit.read",
                    "review.moderate", "ai.assist"));

    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder passwords;
    private final OneTimeCodeService codes;
    private final TokenService tokens;
    private final AuthUserLoader loader;
    private final AuditService audit;
    private final JdbcClient jdbc;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<UserView> search(RoleCode role, UserStatus status, String q, int page, int size) {
        return PageResponse.of(users.search(role, status, q == null ? "" : q.trim().toLowerCase(Locale.ROOT),
                PageResponse.request(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))), UserView::of);
    }

    @Override
    @Transactional
    public UserView createStaff(CreateStaffRequest r, AuthUser actor) {
        if (r.role() == RoleCode.PATIENT) {
            throw ApiException.badRequest("ROLE_NOT_ALLOWED", "Patients register themselves on the website.");
        }
        if (users.findByEmail(r.email()).isPresent()) {
            throw ApiException.conflict("EMAIL_IN_USE", "An account with this email already exists.");
        }
        User user = new User();
        user.setEmail(r.email().trim().toLowerCase(Locale.ROOT));
        user.setFullName(r.fullName().trim());
        user.setPhone(r.phone());
        user.setRole(roles.findByCode(r.role()).orElseThrow());
        user.setPasswordHash(passwords.encode(Hashing.randomToken(32)));
        user.setStatus(UserStatus.ACTIVE);
        user.setTimeZone("Asia/Kolkata");
        users.saveAndFlush(user);
        createRoleRecord(user, r);
        codes.sendInvitation(user);
        audit.record(actor, "STAFF_CREATED", "user", user.getId(), null, r.role() + " account created for " + user.getEmail());
        return UserView.of(user);
    }

    private void createRoleRecord(User user, CreateStaffRequest r) {
        switch (r.role()) {
            case HOSPITAL_ADMIN -> {
                require(r.hospitalId() != null, "Choose the hospital this person works for.");
                jdbc.sql("INSERT INTO hospital_staff (id, hospital_id, user_id) VALUES (:id, :hospital, :user)")
                        .param("id", Ids.next()).param("hospital", r.hospitalId()).param("user", user.getId()).update();
            }
            case DOCTOR -> {
                require(r.doctorId() != null, "Choose the doctor profile this login belongs to.");
                int linked = jdbc.sql("UPDATE doctors SET user_id = :user, updated_at = now() WHERE id = :doctor AND user_id IS NULL")
                        .param("user", user.getId()).param("doctor", r.doctorId()).update();
                if (linked == 0) {
                    throw ApiException.conflict("DOCTOR_ALREADY_LINKED", "This doctor profile already has a login.");
                }
            }
            case AGENCY_COORDINATOR -> jdbc.sql("""
                            INSERT INTO coordinators (id, user_id, languages, max_active_patients)
                            VALUES (:id, :user, :languages, :max)""")
                    .param("id", Ids.next()).param("user", user.getId())
                    .param("languages", r.languages() == null || r.languages().isEmpty() ? new String[]{"en"} : r.languages().toArray(String[]::new))
                    .param("max", r.maxActivePatients() == null ? 25 : r.maxActivePatients()).update();
            case TRAVEL_PARTNER -> {
                require(StringUtils.hasText(r.companyName()), "Enter the company name of the travel partner.");
                jdbc.sql("""
                                INSERT INTO travel_partners (id, user_id, company_name, cities, services)
                                VALUES (:id, :user, :company, :cities, :services)""")
                        .param("id", Ids.next()).param("user", user.getId()).param("company", r.companyName())
                        .param("cities", r.cities() == null ? new String[0] : r.cities().toArray(String[]::new))
                        .param("services", r.services() == null ? new String[0] : r.services().toArray(String[]::new)).update();
            }
            default -> {
            }
        }
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw ApiException.badRequest("MISSING_ROLE_DETAILS", message);
        }
    }

    @Override
    @Transactional
    public UserView changeStatus(UUID userId, StatusRequest request, AuthUser actor) {
        if (userId.equals(actor.id())) {
            throw ApiException.badRequest("OWN_ACCOUNT", "You cannot change the status of your own account.");
        }
        if (request.status() == UserStatus.PENDING_EMAIL) {
            throw ApiException.badRequest("INVALID_STATUS", "An account cannot be moved back to pending.");
        }
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("The account"));
        UserStatus previous = user.getStatus();
        user.setStatus(request.status());
        if (request.status() != UserStatus.ACTIVE) {
            tokens.revokeAll(userId, "ACCOUNT_" + request.status());
        }
        loader.evict(userId);
        audit.record(actor, "ACCOUNT_STATUS_CHANGED", "user", userId, null, previous + " -> " + request.status() + ": " + request.reason());
        return UserView.of(user);
    }

    @Override
    @Transactional
    public UserView resetMfa(UUID userId, AuthUser actor) {
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("The account"));
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        jdbc.sql("DELETE FROM mfa_recovery_codes WHERE user_id = :id").param("id", userId).update();
        tokens.revokeAll(userId, "MFA_RESET");
        audit.record(actor, "MFA_RESET", "user", userId, null, "Two-step verification reset for " + user.getEmail());
        return UserView.of(user);
    }

    @Override
    @Transactional(readOnly = true)
    public RoleMatrix roleMatrix() {
        List<RoleView> roleViews = jdbc.sql("""
                        SELECT r.code, r.name, r.description, r.mfa_required,
                               ARRAY(SELECT p.code FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
                                     WHERE rp.role_id = r.id ORDER BY p.code) AS permissions
                        FROM roles r ORDER BY r.name""")
                .query((rs, n) -> {
                    RoleCode code = RoleCode.valueOf(rs.getString("code"));
                    return new RoleView(code, rs.getString("name"), rs.getString("description"), rs.getBoolean("mfa_required"),
                            List.of((String[]) rs.getArray("permissions").getArray()), AVAILABLE.get(code).stream().sorted().toList());
                }).list();
        List<PermissionView> permissions = jdbc.sql("SELECT code, description FROM permissions ORDER BY code")
                .query((rs, n) -> new PermissionView(rs.getString(1), rs.getString(2))).list();
        return new RoleMatrix(roleViews, permissions);
    }

    @Override
    @Transactional
    public RoleMatrix updatePermissions(RoleCode role, List<String> permissions, AuthUser actor) {
        Set<String> wanted = new HashSet<>(permissions);
        if (role == RoleCode.SUPER_ADMIN && !wanted.containsAll(PROTECTED)) {
            throw ApiException.badRequest("PROTECTED_PERMISSION", "Super administrators must keep " + String.join(", ", PROTECTED) + ".");
        }
        Set<String> foreign = new TreeSet<>(wanted);
        foreign.removeAll(AVAILABLE.get(role));
        if (!foreign.isEmpty()) {
            throw ApiException.badRequest("PERMISSION_NOT_ALLOWED", "This role cannot receive " + String.join(", ", foreign) + ".");
        }
        jdbc.sql("DELETE FROM role_permissions WHERE role_id = (SELECT id FROM roles WHERE code = :role)").param("role", role.name()).update();
        jdbc.sql("""
                        INSERT INTO role_permissions (role_id, permission_id)
                        SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.code = :role AND p.code = ANY (:codes)""")
                .param("role", role.name()).param("codes", wanted.toArray(String[]::new)).update();
        loader.evictAll();
        audit.record(actor, "PERMISSIONS_CHANGED", "role", null, null, role + " now has: " + String.join(", ", new TreeSet<>(wanted)));
        return roleMatrix();
    }
}
