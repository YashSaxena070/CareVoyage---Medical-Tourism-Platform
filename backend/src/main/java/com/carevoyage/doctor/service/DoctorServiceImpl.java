package com.carevoyage.doctor.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Slugs;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorProfileView;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorRequest;
import com.carevoyage.doctor.entity.Doctor;
import com.carevoyage.doctor.repository.DoctorRepository;
import com.carevoyage.hospital.entity.ProfileDecision;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.hospital.repository.HospitalRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.treatment.entity.Specialty;
import com.carevoyage.treatment.repository.SpecialtyRepository;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DoctorServiceImpl implements DoctorService {
    private static final String SELECT = """
            SELECT d.*, h.name AS hospital_name, u.email AS account_email,
                ARRAY(SELECT s.slug FROM doctor_specialties ds JOIN specialties s ON s.id = ds.specialty_id WHERE ds.doctor_id = d.id ORDER BY s.sort_order) AS specialty_slugs,
                (SELECT count(*) FROM consultation_slots cs WHERE cs.doctor_id = d.id AND cs.status = 'AVAILABLE' AND cs.starts_at > now()) AS open_slots""";
    private static final String FROM = " FROM doctors d JOIN hospitals h ON h.id = d.hospital_id LEFT JOIN users u ON u.id = d.user_id";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final DoctorRepository doctors;
    private final HospitalRepository hospitals;
    private final SpecialtyRepository specialties;
    private final UserRepository users;
    private final NotificationService notifications;
    private final CatalogueCache cache;
    private final AuditService audit;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<DoctorProfileView> search(UUID hospitalId, ProfileStatus status, String q, int page, int size) {
        SqlFilter filter = new SqlFilter().and("d.hospital_id = :hospital", "hospital", hospitalId).and("d.status = :status", "status", status)
                .and("(d.full_name ILIKE '%' || :q || '%' OR d.headline ILIKE '%' || :q || '%')", "q", q);
        return paged.run(SELECT, FROM, filter, "(d.status = 'PENDING_REVIEW') DESC, d.full_name", page, size, DoctorServiceImpl::view);
    }

    @Override
    @Transactional(readOnly = true)
    public DoctorProfileView profile(UUID hospitalId, UUID doctorId) {
        require(hospitalId, doctorId);
        return get(doctorId);
    }

    @Override
    @Transactional
    public DoctorProfileView create(UUID hospitalId, DoctorRequest r, AuthUser actor) {
        if (hospitalId == null || !hospitals.existsById(hospitalId)) {
            throw ApiException.notFound("The hospital");
        }
        Doctor d = new Doctor();
        d.setHospitalId(hospitalId);
        String slug = Slugs.of(r.fullName());
        d.setSlug(doctors.existsBySlug(slug) ? Slugs.unique(r.fullName()) : slug);
        apply(d, r, actor);
        doctors.saveAndFlush(d);
        audit.record(actor, "DOCTOR_CREATED", "doctor", d.getId(), null, d.getFullName());
        return get(d.getId());
    }

    @Override
    @Transactional
    public DoctorProfileView update(UUID hospitalId, UUID doctorId, DoctorRequest r, AuthUser actor) {
        Doctor d = require(hospitalId, doctorId);
        boolean credentialsChanged = !d.getFullName().equals(r.fullName().trim()) || !d.getQualifications().equals(r.qualifications())
                || !Objects.equals(d.getRegistrationNumber(), r.registrationNumber().trim()) || !Objects.equals(d.getRegistrationCouncil(), r.registrationCouncil().trim())
                || !d.getBio().equals(r.bio().trim()) || !d.getHeadline().equals(r.headline().trim())
                || !d.getSpecialties().stream().map(Specialty::getSlug).collect(Collectors.toSet()).equals(Set.copyOf(r.specialtySlugs()));
        apply(d, r, actor);
        if (credentialsChanged && d.getStatus() == ProfileStatus.VERIFIED && !actor.isAdmin()) {
            d.setStatus(ProfileStatus.PENDING_REVIEW);
            d.setStatusReason("Credentials or profile texts changed and need a new review.");
            waiting(d);
        }
        doctors.saveAndFlush(d);
        audit.record(actor, "DOCTOR_UPDATED", "doctor", d.getId(), null, d.getFullName() + " (" + d.getStatus() + ")");
        cache.changed();
        return get(doctorId);
    }

    private void apply(Doctor d, DoctorRequest r, AuthUser actor) {
        List<Specialty> found = specialties.findBySlugIn(r.specialtySlugs());
        if (found.size() != Set.copyOf(r.specialtySlugs()).size()) {
            throw ApiException.badRequest("UNKNOWN_SPECIALTY", "Choose specialties from the list.");
        }
        d.setFullName(r.fullName().trim());
        d.setHeadline(r.headline().trim());
        d.setBio(r.bio().trim());
        d.setQualifications(new ArrayList<>(r.qualifications()));
        d.setRegistrationCouncil(r.registrationCouncil().trim());
        d.setRegistrationNumber(r.registrationNumber().trim());
        d.setYearsExperience(r.yearsExperience());
        d.setLanguages(new ArrayList<>(r.languages()));
        d.setConsultationFeeInr(r.consultationFeeInr());
        d.setConsultationMinutes(r.consultationMinutes());
        d.setSpecialties(new LinkedHashSet<>(found));
        if (actor.isAdmin() && r.featured() != null) {
            d.setFeatured(r.featured());
        }
    }

    @Override
    @Transactional
    public DoctorProfileView submit(UUID hospitalId, UUID doctorId, AuthUser actor) {
        Doctor d = require(hospitalId, doctorId);
        d.setStatus(d.getStatus().submit());
        d.setStatusReason(null);
        doctors.saveAndFlush(d);
        waiting(d);
        audit.record(actor, "DOCTOR_SUBMITTED", "doctor", d.getId(), null, d.getFullName() + " sent for review");
        return get(doctorId);
    }

    private void waiting(Doctor d) {
        notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN), NotificationType.STAFF_APPROVAL_WAITING, "/admin/approvals",
                d.getFullName(), "The doctor profile is waiting for a credential check.");
    }

    @Override
    @Transactional
    public DoctorProfileView decide(UUID doctorId, ProfileDecision decision, String reason, AuthUser actor) {
        Doctor d = require(null, doctorId);
        if (decision == ProfileDecision.APPROVE && (!StringUtils.hasText(d.getRegistrationNumber()) || !StringUtils.hasText(d.getRegistrationCouncil()))) {
            throw ApiException.conflict("CREDENTIALS_MISSING", "A doctor cannot be approved without a medical council and registration number.");
        }
        d.setStatus(d.getStatus().decide(decision, reason));
        d.setStatusReason(decision == ProfileDecision.APPROVE ? null : reason.trim());
        if (decision == ProfileDecision.APPROVE) {
            d.setVerifiedAt(clock.instant());
            d.setVerifiedBy(actor.id());
        }
        doctors.saveAndFlush(d);
        audit.record(actor, "DOCTOR_" + decision, "doctor", d.getId(), null, d.getFullName() + (d.getStatusReason() == null ? "" : ": " + d.getStatusReason()));
        notifications.notifyAll(users.findHospitalStaff(d.getHospitalId()), NotificationType.STAFF_PROFILE_DECISION, "/hospital/doctors", d.getFullName(),
                d.getStatus().name().toLowerCase(Locale.ROOT), d.getStatusReason() == null ? "The profile is visible to patients." : d.getStatusReason());
        cache.changed();
        return get(doctorId);
    }

    private Doctor require(UUID hospitalId, UUID doctorId) {
        return (hospitalId == null ? doctors.findById(doctorId) : doctors.findByIdAndHospitalId(doctorId, hospitalId))
                .orElseThrow(() -> ApiException.notFound("The doctor"));
    }

    private DoctorProfileView get(UUID id) {
        return jdbc.sql(SELECT + FROM + " WHERE d.id = :id").param("id", id).query(DoctorServiceImpl::view).single();
    }

    private static DoctorProfileView view(ResultSet rs, int n) throws SQLException {
        return new DoctorProfileView(Rows.uuid(rs, "id"), Rows.uuid(rs, "hospital_id"), rs.getString("hospital_name"), rs.getString("slug"),
                rs.getString("full_name"), rs.getString("headline"), rs.getString("bio"), Rows.strings(rs, "qualifications"),
                rs.getString("registration_council"), rs.getString("registration_number"), rs.getInt("years_experience"), Rows.strings(rs, "languages"),
                rs.getBigDecimal("consultation_fee_inr"), rs.getInt("consultation_minutes"), Rows.strings(rs, "specialty_slugs"),
                Rows.enumeration(rs, "status", ProfileStatus.class), rs.getString("status_reason"), Rows.instant(rs, "verified_at"),
                rs.getBoolean("featured"), rs.getBoolean("is_demo"), rs.getString("account_email"), rs.getInt("open_slots"), Rows.instant(rs, "updated_at"));
    }
}
