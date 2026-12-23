package com.carevoyage.hospital.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.dto.HospitalDtos.PackageRequest;
import com.carevoyage.hospital.dto.HospitalDtos.PackageView;
import com.carevoyage.hospital.entity.HospitalPackage;
import com.carevoyage.hospital.entity.PackageStatus;
import com.carevoyage.hospital.entity.PriceSource;
import com.carevoyage.hospital.repository.HospitalPackageRepository;
import com.carevoyage.hospital.repository.HospitalRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.treatment.entity.Treatment;
import com.carevoyage.treatment.repository.TreatmentRepository;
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
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class HospitalPackageServiceImpl implements HospitalPackageService {
    private static final String SELECT = """
            SELECT ht.*, h.slug AS hospital_slug, h.name AS hospital_name, h.city AS hospital_city, t.slug AS treatment_slug, t.name AS treatment_name""";
    private static final String FROM = " FROM hospital_treatments ht JOIN hospitals h ON h.id = ht.hospital_id JOIN treatments t ON t.id = ht.treatment_id";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final HospitalPackageRepository packages;
    private final TreatmentRepository treatments;
    private final HospitalRepository hospitals;
    private final UserRepository users;
    private final NotificationService notifications;
    private final CatalogueCache cache;
    private final AuditService audit;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<PackageView> published(UUID treatmentId, String hospitalSlug) {
        SqlFilter filter = new SqlFilter().and("ht.status = 'PUBLISHED' AND h.status = 'VERIFIED' AND t.published")
                .and("ht.treatment_id = :treatment", "treatment", treatmentId).and("h.slug = :hospital", "hospital", hospitalSlug);
        return list(filter, "ht.price_min_inr, h.name");
    }

    @Override
    @Transactional(readOnly = true)
    public List<PackageView> publishedByHospital(UUID hospitalId) {
        return list(new SqlFilter().and("ht.status = 'PUBLISHED' AND t.published").and("ht.hospital_id = :id", "id", hospitalId), "t.name");
    }

    @Override
    @Transactional(readOnly = true)
    public List<PackageView> ofHospital(UUID hospitalId) {
        return list(new SqlFilter().and("ht.status <> 'ARCHIVED'").and("ht.hospital_id = :id", "id", hospitalId), "t.name");
    }

    private List<PackageView> list(SqlFilter filter, String order) {
        return jdbc.sql(SELECT + FROM + filter.where() + " ORDER BY " + order).params(filter.params()).query(HospitalPackageServiceImpl::view).list();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PackageView> search(PackageStatus status, UUID hospitalId, int page, int size) {
        return paged.run(SELECT, FROM, new SqlFilter().and("ht.status = :status", "status", status).and("ht.hospital_id = :hospital", "hospital", hospitalId), "ht.updated_at DESC", page, size, HospitalPackageServiceImpl::view);
    }

    @Override
    @Transactional
    public PackageView save(UUID hospitalId, UUID packageId, PackageRequest r, AuthUser actor) {
        if (r.priceMaxInr().compareTo(r.priceMinInr()) < 0) {
            throw ApiException.badRequest("INVALID_RANGE", "The highest price cannot be below the lowest price.");
        }
        Treatment treatment = treatments.findBySlug(r.treatmentSlug()).orElseThrow(() -> ApiException.badRequest("UNKNOWN_TREATMENT", "Choose a treatment from the list."));
        HospitalPackage p = packageId == null ? new HospitalPackage()
                : packages.findByIdAndHospitalId(packageId, hospitalId).orElseThrow(() -> ApiException.notFound("The package"));
        p.setHospitalId(hospitalId);
        p.setTreatmentId(treatment.getId());
        p.setPackageName(r.packageName().trim());
        p.setDescription(r.description().trim());
        p.setPriceMinInr(r.priceMinInr());
        p.setPriceMaxInr(r.priceMaxInr());
        p.setStayDays(r.stayDays());
        p.setIncluded(new ArrayList<>(r.included()));
        p.setExcluded(new ArrayList<>(r.excluded()));
        p.setPriceSource(actor.is(RoleCode.HOSPITAL_ADMIN) ? PriceSource.HOSPITAL_CONFIRMED : PriceSource.AGENCY_ESTIMATE);
        p.setLastVerifiedOn(LocalDate.now(clock));
        p.setStatus(PackageStatus.PENDING_REVIEW);
        p.setDemo(false);
        packages.saveAndFlush(p);
        audit.record(actor, "PACKAGE_SAVED", "hospital_package", p.getId(), null, p.getPackageName() + ": INR " + p.getPriceMinInr() + " to " + p.getPriceMaxInr());
        String hospital = hospitals.findById(hospitalId).orElseThrow(() -> ApiException.notFound("The hospital")).getName();
        notifications.notifyAll(users.findActiveByRole(RoleCode.SUPER_ADMIN), NotificationType.STAFF_APPROVAL_WAITING, "/admin/approvals",
                hospital, "Package \"" + p.getPackageName() + "\" is waiting for a review.");
        cache.changed();
        return get(p.getId());
    }

    @Override
    @Transactional
    public void archive(UUID hospitalId, UUID packageId, AuthUser actor) {
        HospitalPackage p = packages.findByIdAndHospitalId(packageId, hospitalId).orElseThrow(() -> ApiException.notFound("The package"));
        p.setStatus(PackageStatus.ARCHIVED);
        audit.record(actor, "PACKAGE_ARCHIVED", "hospital_package", p.getId(), null, p.getPackageName());
        cache.changed();
    }

    @Override
    @Transactional
    public PackageView decide(UUID packageId, boolean approve, String reason, AuthUser actor) {
        HospitalPackage p = packages.findById(packageId).orElseThrow(() -> ApiException.notFound("The package"));
        if (p.getStatus() != PackageStatus.PENDING_REVIEW) {
            throw ApiException.conflict("INVALID_STATUS", "This package is not waiting for a review.");
        }
        if (!approve && !StringUtils.hasText(reason)) {
            throw ApiException.badRequest("REASON_REQUIRED", "Give a reason so that the hospital knows what to correct.");
        }
        p.setStatus(approve ? PackageStatus.PUBLISHED : PackageStatus.REJECTED);
        packages.saveAndFlush(p);
        audit.record(actor, approve ? "PACKAGE_APPROVED" : "PACKAGE_REJECTED", "hospital_package", p.getId(), null, p.getPackageName() + (reason == null ? "" : ": " + reason));
        notifications.notifyAll(users.findHospitalStaff(p.getHospitalId()), NotificationType.STAFF_PROFILE_DECISION, "/hospital/packages",
                p.getPackageName(), approve ? "published" : "not accepted", approve ? "Patients can now see this package range." : reason);
        cache.changed();
        return get(packageId);
    }

    private PackageView get(UUID id) {
        return jdbc.sql(SELECT + FROM + " WHERE ht.id = :id").param("id", id).query(HospitalPackageServiceImpl::view).single();
    }

    private static PackageView view(ResultSet rs, int n) throws SQLException {
        return new PackageView(Rows.uuid(rs, "id"), Rows.uuid(rs, "hospital_id"), rs.getString("hospital_slug"), rs.getString("hospital_name"),
                rs.getString("hospital_city"), rs.getString("treatment_slug"), rs.getString("treatment_name"), rs.getString("package_name"),
                rs.getString("description"), rs.getBigDecimal("price_min_inr"), rs.getBigDecimal("price_max_inr"), rs.getInt("stay_days"),
                Rows.strings(rs, "included"), Rows.strings(rs, "excluded"), Rows.enumeration(rs, "price_source", PriceSource.class),
                Rows.date(rs, "last_verified_on"), Rows.enumeration(rs, "status", PackageStatus.class), rs.getBoolean("is_demo"));
    }
}
