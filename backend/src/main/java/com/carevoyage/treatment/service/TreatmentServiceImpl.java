package com.carevoyage.treatment.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Slugs;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.hospital.service.HospitalPackageService;
import com.carevoyage.pricing.entity.Reliability;
import com.carevoyage.pricing.service.BenchmarkService;
import com.carevoyage.treatment.dto.TreatmentDtos.ProcessStep;
import com.carevoyage.treatment.dto.TreatmentDtos.SpecialtyView;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentCard;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentDetail;
import com.carevoyage.treatment.dto.TreatmentDtos.TreatmentRequest;
import com.carevoyage.treatment.entity.Treatment;
import com.carevoyage.treatment.repository.SpecialtyRepository;
import com.carevoyage.treatment.repository.TreatmentRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TreatmentServiceImpl implements TreatmentService {
    private static final String SELECT = """
            SELECT t.*, s.slug AS specialty_slug, s.name AS specialty_name, b.amount_min AS in_min, b.amount_max AS in_max, b.reliability,
                   (SELECT count(DISTINCT ht.hospital_id) FROM hospital_treatments ht JOIN hospitals h ON h.id = ht.hospital_id
                    WHERE ht.treatment_id = t.id AND ht.status = 'PUBLISHED' AND h.status = 'VERIFIED') AS hospital_count""";
    private static final String FROM = """
             FROM treatments t JOIN specialties s ON s.id = t.specialty_id
            LEFT JOIN treatment_benchmarks b ON b.treatment_id = t.id AND b.currency_code = 'INR'
                 AND b.country_id = (SELECT id FROM countries WHERE iso_code = 'IN')""";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final TreatmentRepository treatments;
    private final SpecialtyRepository specialties;
    private final BenchmarkService benchmarks;
    private final HospitalPackageService packages;
    private final CatalogueCache cache;
    private final AuditService audit;
    private final JsonMapper json;

    @Override
    @Transactional(readOnly = true)
    public List<SpecialtyView> specialties() {
        return cache.get("specialties", new TypeReference<>() {
        }, () -> jdbc.sql("""
                        SELECT s.slug, s.name, s.description,
                               (SELECT count(*) FROM treatments t WHERE t.specialty_id = s.id AND t.published) AS treatment_count,
                               (SELECT count(*) FROM hospital_specialties hs JOIN hospitals h ON h.id = hs.hospital_id
                                WHERE hs.specialty_id = s.id AND h.status = 'VERIFIED') AS hospital_count
                        FROM specialties s ORDER BY s.sort_order, s.name""")
                .query((rs, n) -> new SpecialtyView(rs.getString("slug"), rs.getString("name"), rs.getString("description"),
                        rs.getInt("treatment_count"), rs.getInt("hospital_count"))).list());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<TreatmentCard> search(String q, String specialty, Boolean popular, boolean includeUnpublished, int page, int size) {
        SqlFilter filter = new SqlFilter()
                .and("(t.search_vector @@ websearch_to_tsquery('english', :q) OR t.name ILIKE '%' || :q || '%' OR s.name ILIKE '%' || :q || '%')", "q", q)
                .and("s.slug = :specialty", "specialty", specialty)
                .and("t.popular = :popular", "popular", popular);
        if (!includeUnpublished) {
            filter.and("t.published");
        }
        String order = StringUtils.hasText(q)
                ? "(t.name ILIKE :q || '%') DESC, ts_rank(t.search_vector, websearch_to_tsquery('english', :q)) DESC, t.name"
                : "t.popular DESC, s.sort_order, t.name";
        return paged.run(SELECT, FROM, filter, order, page, size, TreatmentServiceImpl::card);
    }

    @Override
    @Transactional(readOnly = true)
    public TreatmentDetail detail(String slug, boolean includeUnpublished) {
        SqlFilter filter = new SqlFilter().and("t.slug = :slug", "slug", slug);
        if (!includeUnpublished) {
            filter.and("t.published");
        }
        return jdbc.sql(SELECT + FROM + filter.where()).params(filter.params())
                .query((rs, n) -> {
                    TreatmentCard card = card(rs, n);
                    List<ProcessStep> steps = json.readValue(rs.getString("process_steps"), new TypeReference<>() {
                    });
                    return new TreatmentDetail(card, rs.getString("description"), steps, rs.getInt("hospital_stay_min_days"),
                            rs.getInt("hospital_stay_max_days"), Rows.strings(rs, "included_services"), Rows.strings(rs, "excluded_services"),
                            Rows.strings(rs, "additional_expenses"), rs.getString("medical_disclaimer"),
                            benchmarks.forTreatment(card.id()), packages.published(card.id(), null));
                }).optional().orElseThrow(() -> ApiException.notFound("The treatment"));
    }

    private static TreatmentCard card(ResultSet rs, int n) throws SQLException {
        return new TreatmentCard(Rows.uuid(rs, "id"), rs.getString("slug"), rs.getString("name"), rs.getString("summary"),
                rs.getString("specialty_slug"), rs.getString("specialty_name"), rs.getString("procedure_duration"),
                rs.getInt("india_stay_min_days"), rs.getInt("india_stay_max_days"), rs.getBoolean("popular"), rs.getBoolean("published"),
                rs.getInt("hospital_count"), rs.getBigDecimal("in_min"), rs.getBigDecimal("in_max"),
                Rows.enumeration(rs, "reliability", Reliability.class));
    }

    @Override
    @Transactional
    public TreatmentDetail create(TreatmentRequest r, AuthUser actor) {
        String slug = Slugs.of(r.name());
        if (treatments.findBySlug(slug).isPresent()) {
            throw ApiException.conflict("TREATMENT_EXISTS", "A treatment with this name already exists.");
        }
        Treatment treatment = new Treatment();
        treatment.setSlug(slug);
        return save(treatment, r, "TREATMENT_CREATED", actor);
    }

    @Override
    @Transactional
    public TreatmentDetail update(UUID id, TreatmentRequest r, AuthUser actor) {
        return save(treatments.findById(id).orElseThrow(() -> ApiException.notFound("The treatment")), r, "TREATMENT_UPDATED", actor);
    }

    private TreatmentDetail save(Treatment t, TreatmentRequest r, String action, AuthUser actor) {
        if (r.hospitalStayMaxDays() < r.hospitalStayMinDays() || r.indiaStayMaxDays() < r.indiaStayMinDays()) {
            throw ApiException.badRequest("INVALID_RANGE", "The longest stay cannot be shorter than the shortest stay.");
        }
        t.setSpecialty(specialties.findBySlug(r.specialtySlug()).orElseThrow(() -> ApiException.badRequest("UNKNOWN_SPECIALTY", "Choose a specialty from the list.")));
        t.setName(r.name().trim());
        t.setSummary(r.summary().trim());
        t.setDescription(r.description().trim());
        t.setProcessSteps(json.writeValueAsString(r.steps()));
        t.setProcedureDuration(r.procedureDuration().trim());
        t.setHospitalStayMinDays(r.hospitalStayMinDays());
        t.setHospitalStayMaxDays(r.hospitalStayMaxDays());
        t.setIndiaStayMinDays(r.indiaStayMinDays());
        t.setIndiaStayMaxDays(r.indiaStayMaxDays());
        t.setIncludedServices(new ArrayList<>(r.included()));
        t.setExcludedServices(new ArrayList<>(r.excluded()));
        t.setAdditionalExpenses(new ArrayList<>(r.additionalExpenses()));
        t.setMedicalDisclaimer(r.medicalDisclaimer().trim());
        t.setPopular(r.popular());
        t.setPublished(r.published());
        treatments.saveAndFlush(t);
        audit.record(actor, action, "treatment", t.getId(), null, t.getName() + (t.isPublished() ? " (published)" : " (hidden)"));
        cache.changed();
        return detail(t.getSlug(), true);
    }
}
