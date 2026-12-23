package com.carevoyage.review.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.review.dto.ReviewDtos.PatientReviews;
import com.carevoyage.review.dto.ReviewDtos.ReviewRequest;
import com.carevoyage.review.dto.ReviewDtos.ReviewView;
import com.carevoyage.review.entity.Review;
import com.carevoyage.review.entity.ReviewStatus;
import com.carevoyage.review.repository.ReviewRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewServiceImpl implements ReviewService {
    private static final String SELECT = "SELECT r.*, c.name AS country_name, h.slug AS hospital_slug, h.name AS hospital_name, t.slug AS treatment_slug, t.name AS treatment_name";
    private static final String FROM = " FROM reviews r JOIN countries c ON c.id = r.country_id LEFT JOIN hospitals h ON h.id = r.hospital_id LEFT JOIN treatments t ON t.id = r.treatment_id";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final ReviewRepository reviews;
    private final PatientProfileRepository patients;
    private final AuditService audit;
    private final CatalogueCache catalogue;
    private final Clock clock;

    private record TreatedCase(UUID hospitalId, UUID treatmentId, String hospitalName) {
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ReviewView> published(String hospital, String treatment, int page, int size) {
        SqlFilter filter = new SqlFilter().and("r.status = 'PUBLISHED'").and("h.slug = :hospital", "hospital", hospital).and("t.slug = :treatment", "treatment", treatment);
        return paged.run(SELECT, FROM, filter, "r.created_at DESC", page, size, ReviewServiceImpl::view);
    }

    @Override
    @Transactional(readOnly = true)
    public PatientReviews ofPatient(UUID patientId) {
        List<ReviewView> own = jdbc.sql(SELECT + FROM + " WHERE r.patient_id = :id ORDER BY r.created_at DESC").param("id", patientId).query(ReviewServiceImpl::view).list();
        Optional<TreatedCase> open = reviewable(patientId);
        return new PatientReviews(own, open.isPresent(), open.map(TreatedCase::hospitalName).orElse(null));
    }

    /** Only people who were treated through the platform can review, once per hospital. */
    private Optional<TreatedCase> reviewable(UUID patientId) {
        return jdbc.sql("""
                        SELECT ih.hospital_id, ti.treatment_id, h.name FROM inquiry_hospitals ih JOIN treatment_inquiries ti ON ti.id = ih.inquiry_id
                        JOIN hospitals h ON h.id = ih.hospital_id WHERE ti.patient_id = :id AND ih.status = 'DISCHARGED'
                          AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.patient_id = :id AND r.hospital_id = ih.hospital_id)
                        ORDER BY ih.discharged_at DESC LIMIT 1""").param("id", patientId)
                .query((rs, n) -> new TreatedCase(Rows.uuid(rs, "hospital_id"), Rows.uuid(rs, "treatment_id"), rs.getString("name"))).optional();
    }

    @Override
    @Transactional
    public ReviewView submit(AuthUser me, ReviewRequest r) {
        TreatedCase treated = reviewable(me.patientId()).orElseThrow(() -> ApiException.conflict("NOTHING_TO_REVIEW", "You can write a review after you were discharged."));
        PatientProfile patient = patients.findDetailed(me.patientId()).orElseThrow(() -> ApiException.notFound("The patient"));
        Review review = new Review();
        review.setPatientId(patient.getId());
        review.setHospitalId(treated.hospitalId());
        review.setTreatmentId(treated.treatmentId());
        review.setCountryId(patient.getCountry().getId());
        review.setDisplayName(r.displayName().trim());
        review.setRating(r.rating());
        review.setTitle(r.title().trim());
        review.setBody(r.body().trim());
        review.setPublishConsent(r.publishConsent());
        reviews.saveAndFlush(review);
        audit.record(me, "REVIEW_SUBMITTED", "review", review.getId(), patient.getId(), "Rating " + r.rating() + (r.publishConsent() ? ", may be published" : ", private"));
        return get(review.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ReviewView> search(ReviewStatus status, int page, int size) {
        return paged.run(SELECT, FROM, new SqlFilter().and("r.status = :status", "status", status), "(r.status = 'PENDING' AND r.publish_consent) DESC, r.created_at DESC", page, size, ReviewServiceImpl::view);
    }

    @Override
    @Transactional
    public ReviewView moderate(UUID id, boolean publish, AuthUser actor) {
        Review review = reviews.findById(id).orElseThrow(() -> ApiException.notFound("The review"));
        if (publish && !review.isPublishConsent()) {
            throw ApiException.conflict("NO_PUBLISH_CONSENT", "The patient did not agree to publish this review.");
        }
        review.setStatus(publish ? ReviewStatus.PUBLISHED : ReviewStatus.REJECTED);
        review.setModeratedBy(actor.id());
        review.setModeratedAt(clock.instant());
        reviews.saveAndFlush(review);
        audit.record(actor, publish ? "REVIEW_PUBLISHED" : "REVIEW_REJECTED", "review", id, review.getPatientId(), review.getTitle());
        catalogue.changed();
        return get(id);
    }

    private ReviewView get(UUID id) {
        return jdbc.sql(SELECT + FROM + " WHERE r.id = :id").param("id", id).query(ReviewServiceImpl::view).single();
    }

    private static ReviewView view(ResultSet rs, int n) throws SQLException {
        return new ReviewView(Rows.uuid(rs, "id"), rs.getString("display_name"), rs.getString("country_name"), rs.getInt("rating"), rs.getString("title"),
                rs.getString("body"), rs.getString("hospital_slug"), rs.getString("hospital_name"), rs.getString("treatment_slug"), rs.getString("treatment_name"),
                rs.getBoolean("publish_consent"), Rows.enumeration(rs, "status", ReviewStatus.class), Rows.instant(rs, "created_at"), rs.getBoolean("is_demo"));
    }
}
