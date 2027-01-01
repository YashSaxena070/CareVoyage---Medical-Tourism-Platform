package com.carevoyage.hospital.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.malware.UploadGuard;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.storage.FileInspector;
import com.carevoyage.common.storage.ObjectStorage;
import com.carevoyage.common.util.Slugs;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationRequest;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalProfileView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalRequest;
import com.carevoyage.hospital.dto.HospitalDtos.ImageView;
import com.carevoyage.hospital.entity.AccreditationStatus;
import com.carevoyage.hospital.entity.Hospital;
import com.carevoyage.hospital.entity.HospitalAccreditation;
import com.carevoyage.hospital.entity.HospitalImage;
import com.carevoyage.hospital.entity.ProfileDecision;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.hospital.repository.HospitalAccreditationRepository;
import com.carevoyage.hospital.repository.HospitalImageRepository;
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
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class HospitalServiceImpl implements HospitalService {
    private static final int MAX_IMAGES = 8;
    private static final String SELECT = """
            SELECT h.*,
                ARRAY(SELECT s.slug FROM hospital_specialties hs JOIN specialties s ON s.id = hs.specialty_id WHERE hs.hospital_id = h.id ORDER BY s.sort_order) AS specialty_slugs,
                (SELECT count(*) FROM doctors d WHERE d.hospital_id = h.id) AS doctor_count,
                (SELECT count(*) FROM hospital_treatments ht WHERE ht.hospital_id = h.id AND ht.status <> 'ARCHIVED') AS package_count,
                (SELECT count(*) FROM hospital_staff st WHERE st.hospital_id = h.id) AS staff_count""";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final HospitalRepository hospitals;
    private final HospitalAccreditationRepository accreditations;
    private final HospitalImageRepository images;
    private final SpecialtyRepository specialties;
    private final UserRepository users;
    private final NotificationService notifications;
    private final FileInspector inspector;
    private final UploadGuard uploads;
    private final ObjectStorage storage;
    private final CatalogueCache cache;
    private final AuditService audit;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public HospitalProfileView profile(UUID hospitalId) {
        return jdbc.sql(SELECT + " FROM hospitals h WHERE h.id = :id").param("id", hospitalId).query(this::view).optional()
                .orElseThrow(() -> ApiException.notFound("The hospital"));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<HospitalProfileView> search(ProfileStatus status, String q, int page, int size) {
        SqlFilter filter = new SqlFilter().and("h.status = :status", "status", status).and("(h.name ILIKE '%' || :q || '%' OR h.city ILIKE '%' || :q || '%')", "q", q);
        return paged.run(SELECT, " FROM hospitals h", filter, "(h.status = 'PENDING_REVIEW') DESC, h.name", page, size, this::view);
    }

    @Override
    @Transactional
    public HospitalProfileView create(HospitalRequest r, AuthUser actor) {
        Hospital h = new Hospital();
        String slug = Slugs.of(r.name() + " " + r.city());
        h.setSlug(hospitals.existsBySlug(slug) ? Slugs.unique(r.name() + " " + r.city()) : slug);
        apply(h, r, actor);
        hospitals.saveAndFlush(h);
        audit.record(actor, "HOSPITAL_CREATED", "hospital", h.getId(), null, h.getName() + ", " + h.getCity());
        return profile(h.getId());
    }

    @Override
    @Transactional
    public HospitalProfileView update(UUID hospitalId, HospitalRequest r, AuthUser actor) {
        Hospital h = require(hospitalId);
        Set<String> before = h.getSpecialties().stream().map(Specialty::getSlug).collect(Collectors.toSet());
        boolean identityChanged = !h.getName().equals(r.name().trim()) || !h.getCity().equals(r.city().trim()) || !h.getAddress().equals(r.address().trim())
                || !h.getDescription().equals(r.description().trim()) || !h.getSummary().equals(r.summary().trim()) || !before.equals(Set.copyOf(r.specialtySlugs()));
        apply(h, r, actor);
        // Only an administrator may approve what patients read, so a verified profile goes back to review
        if (identityChanged && h.getStatus() == ProfileStatus.VERIFIED && !actor.isAdmin()) {
            h.setStatus(ProfileStatus.PENDING_REVIEW);
            h.setStatusReason("Name, location, texts or specialties changed and need a new review.");
            waiting(h);
        }
        hospitals.saveAndFlush(h);
        audit.record(actor, "HOSPITAL_UPDATED", "hospital", h.getId(), null, h.getName() + " (" + h.getStatus() + ")");
        cache.changed();
        return profile(hospitalId);
    }

    private void apply(Hospital h, HospitalRequest r, AuthUser actor) {
        List<Specialty> found = specialties.findBySlugIn(r.specialtySlugs());
        if (found.size() != Set.copyOf(r.specialtySlugs()).size()) {
            throw ApiException.badRequest("UNKNOWN_SPECIALTY", "Choose specialties from the list.");
        }
        h.setName(r.name().trim());
        h.setCity(r.city().trim());
        h.setState(r.state().trim());
        h.setAddress(r.address().trim());
        h.setSummary(r.summary().trim());
        h.setDescription(r.description().trim());
        h.setContactEmail(r.contactEmail().trim());
        h.setContactPhone(r.contactPhone().trim());
        h.setWebsite(StringUtils.hasText(r.website()) ? r.website().trim() : null);
        h.setEstablishedYear(r.establishedYear());
        h.setBedCount(r.bedCount());
        h.setNearestAirport(r.nearestAirport());
        h.setAirportDistanceKm(r.airportDistanceKm());
        h.setPosition(r.position());
        h.setFacilities(new ArrayList<>(r.facilities()));
        h.setLanguages(new ArrayList<>(r.languages()));
        h.setSpecialties(new LinkedHashSet<>(found));
        if (actor.isAdmin() && r.featured() != null) {
            h.setFeatured(r.featured());
        }
    }

    @Override
    @Transactional
    public HospitalProfileView submit(UUID hospitalId, AuthUser actor) {
        Hospital h = require(hospitalId);
        h.setStatus(h.getStatus().submit());
        h.setStatusReason(null);
        hospitals.saveAndFlush(h);
        waiting(h);
        audit.record(actor, "HOSPITAL_SUBMITTED", "hospital", h.getId(), null, h.getName() + " sent for review");
        return profile(hospitalId);
    }

    private void waiting(Hospital h) {
        notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN), NotificationType.STAFF_APPROVAL_WAITING, "/admin/approvals",
                h.getName(), "The hospital profile is waiting for a review.");
    }

    @Override
    @Transactional
    public HospitalProfileView decide(UUID hospitalId, ProfileDecision decision, String reason, AuthUser actor) {
        Hospital h = require(hospitalId);
        h.setStatus(h.getStatus().decide(decision, reason));
        h.setStatusReason(decision == ProfileDecision.APPROVE ? null : reason.trim());
        if (decision == ProfileDecision.APPROVE) {
            h.setVerifiedAt(clock.instant());
            h.setVerifiedBy(actor.id());
        }
        hospitals.saveAndFlush(h);
        audit.record(actor, "HOSPITAL_" + decision, "hospital", h.getId(), null, h.getName() + (h.getStatusReason() == null ? "" : ": " + h.getStatusReason()));
        notifications.notifyAll(users.findHospitalStaff(hospitalId), NotificationType.STAFF_PROFILE_DECISION, "/hospital/profile", h.getName(),
                h.getStatus().name().toLowerCase(Locale.ROOT), h.getStatusReason() == null ? "The profile is visible to patients." : h.getStatusReason());
        cache.changed();
        return profile(hospitalId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccreditationView> accreditations(UUID hospitalId, AccreditationStatus status) {
        SqlFilter filter = new SqlFilter().and("a.hospital_id = :hospital", "hospital", hospitalId).and("a.status = :status", "status", status);
        return jdbc.sql("SELECT a.*, h.name AS hospital_name FROM hospital_accreditations a JOIN hospitals h ON h.id = a.hospital_id" + filter.where() + " ORDER BY a.created_at DESC")
                .params(filter.params()).query((rs, n) -> new AccreditationView(Rows.uuid(rs, "id"), Rows.uuid(rs, "hospital_id"), rs.getString("hospital_name"),
                        rs.getString("body"), rs.getString("certificate_number"), Rows.date(rs, "valid_from"), Rows.date(rs, "valid_until"),
                        Rows.enumeration(rs, "status", AccreditationStatus.class), Rows.instant(rs, "verified_at"))).list();
    }

    @Override
    @Transactional
    public AccreditationView addAccreditation(UUID hospitalId, AccreditationRequest r, AuthUser actor) {
        if (!r.validUntil().isAfter(r.validFrom()) || r.validUntil().isBefore(LocalDate.now(clock))) {
            throw ApiException.badRequest("INVALID_DATE", "Enter a certificate that is still valid.");
        }
        Hospital h = require(hospitalId);
        HospitalAccreditation a = new HospitalAccreditation();
        a.setHospitalId(hospitalId);
        a.setBody(r.body().trim());
        a.setCertificateNumber(r.certificateNumber().trim());
        a.setValidFrom(r.validFrom());
        a.setValidUntil(r.validUntil());
        accreditations.saveAndFlush(a);
        audit.record(actor, "ACCREDITATION_ADDED", "hospital_accreditation", a.getId(), null, h.getName() + ": " + a.getBody() + " " + a.getCertificateNumber());
        notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN), NotificationType.STAFF_APPROVAL_WAITING, "/admin/approvals",
                h.getName(), "Check the certificate " + a.getCertificateNumber() + " with " + a.getBody() + ".");
        return view(a, h.getName());
    }

    @Override
    @Transactional
    public void removeAccreditation(UUID hospitalId, UUID accreditationId, AuthUser actor) {
        HospitalAccreditation a = accreditations.findByIdAndHospitalId(accreditationId, hospitalId).orElseThrow(() -> ApiException.notFound("The accreditation"));
        accreditations.delete(a);
        audit.record(actor, "ACCREDITATION_REMOVED", "hospital_accreditation", a.getId(), null, a.getBody() + " " + a.getCertificateNumber());
        cache.changed();
    }

    @Override
    @Transactional
    public AccreditationView decideAccreditation(UUID accreditationId, boolean verified, AuthUser actor) {
        HospitalAccreditation a = accreditations.findById(accreditationId).orElseThrow(() -> ApiException.notFound("The accreditation"));
        a.setStatus(verified ? AccreditationStatus.VERIFIED : AccreditationStatus.REJECTED);
        a.setVerifiedBy(actor.id());
        a.setVerifiedAt(clock.instant());
        accreditations.saveAndFlush(a);
        String hospital = require(a.getHospitalId()).getName();
        audit.record(actor, verified ? "ACCREDITATION_VERIFIED" : "ACCREDITATION_REJECTED", "hospital_accreditation", a.getId(), null, hospital + ": " + a.getBody() + " " + a.getCertificateNumber());
        cache.changed();
        return view(a, hospital);
    }

    private static AccreditationView view(HospitalAccreditation a, String hospital) {
        return new AccreditationView(a.getId(), a.getHospitalId(), hospital, a.getBody(), a.getCertificateNumber(), a.getValidFrom(), a.getValidUntil(), a.getStatus(), a.getVerifiedAt());
    }

    @Override
    @Transactional
    public ImageView addImage(UUID hospitalId, String filename, byte[] content, String caption, AuthUser actor) {
        require(hospitalId);
        String type = inspector.inspect(filename, content).contentType();
        if (!type.startsWith("image/")) {
            throw ApiException.badRequest("UNSUPPORTED_FILE", "Upload a JPG or PNG photo.");
        }
        int count = images.countByHospitalId(hospitalId);
        if (count >= MAX_IMAGES) {
            throw ApiException.conflict("TOO_MANY_IMAGES", "A profile can have up to " + MAX_IMAGES + " photos. Remove one first.");
        }
        uploads.requireClean(content, actor.id());
        HospitalImage image = new HospitalImage();
        image.setHospitalId(hospitalId);
        image.setStorageKey("hospital-images/" + hospitalId + "/" + UUID.randomUUID());
        image.setContentType(type);
        image.setCaption(caption.trim());
        image.setSortOrder(count);
        images.saveAndFlush(image);
        storage.put(image.getStorageKey(), content, type);
        audit.record(actor, "HOSPITAL_IMAGE_ADDED", "hospital", hospitalId, null, image.getCaption());
        cache.changed();
        return new ImageView(image.getId(), image.getCaption());
    }

    @Override
    @Transactional
    public void removeImage(UUID hospitalId, UUID imageId, AuthUser actor) {
        HospitalImage image = images.findByIdAndHospitalId(imageId, hospitalId).orElseThrow(() -> ApiException.notFound("The photo"));
        images.delete(image);
        images.flush();
        storage.delete(image.getStorageKey());
        audit.record(actor, "HOSPITAL_IMAGE_REMOVED", "hospital", hospitalId, null, image.getCaption());
        cache.changed();
    }

    @Override
    @Transactional(readOnly = true)
    public Photo photo(UUID imageId, AuthUser me) {
        HospitalImage image = images.findById(imageId).filter(i -> me.isAdmin() || i.getHospitalId().equals(me.hospitalId()))
                .orElseThrow(() -> ApiException.notFound("The photo"));
        return new Photo(storage.get(image.getStorageKey()), image.getContentType());
    }

    private Hospital require(UUID id) {
        return hospitals.findById(id).orElseThrow(() -> ApiException.notFound("The hospital"));
    }

    private HospitalProfileView view(ResultSet rs, int n) throws SQLException {
        UUID id = Rows.uuid(rs, "id");
        List<ImageView> photos = jdbc.sql("SELECT id, caption FROM hospital_images WHERE hospital_id = :id ORDER BY sort_order, created_at").param("id", id)
                .query((row, i) -> new ImageView(Rows.uuid(row, "id"), row.getString("caption"))).list();
        return new HospitalProfileView(id, rs.getString("slug"), rs.getString("name"), rs.getString("city"), rs.getString("state"), rs.getString("address"),
                rs.getString("summary"), rs.getString("description"), rs.getString("contact_email"), rs.getString("contact_phone"), rs.getString("website"),
                Rows.integer(rs, "established_year"), Rows.integer(rs, "bed_count"), rs.getString("nearest_airport"), Rows.integer(rs, "airport_distance_km"),
                Rows.strings(rs, "facilities"), Rows.strings(rs, "languages"), Rows.strings(rs, "specialty_slugs"), Rows.enumeration(rs, "status", ProfileStatus.class),
                rs.getString("status_reason"), Rows.instant(rs, "verified_at"), rs.getBoolean("featured"), rs.getBoolean("is_demo"), rs.getInt("doctor_count"),
                rs.getInt("package_count"), rs.getInt("staff_count"), Rows.instant(rs, "updated_at"), photos, Rows.position(rs));
    }
}
