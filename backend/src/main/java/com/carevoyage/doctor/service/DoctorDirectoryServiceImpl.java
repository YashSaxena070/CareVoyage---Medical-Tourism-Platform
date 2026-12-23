package com.carevoyage.doctor.service;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorCard;
import com.carevoyage.doctor.dto.DoctorDtos.DoctorDetail;
import com.carevoyage.doctor.dto.DoctorDtos.TreatmentLink;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DoctorDirectoryServiceImpl implements DoctorDirectoryService {
    private static final String SELECT = """
            SELECT d.*, h.slug AS hospital_slug, h.name AS hospital_name, h.city,
                ARRAY(SELECT s.name FROM doctor_specialties ds JOIN specialties s ON s.id = ds.specialty_id WHERE ds.doctor_id = d.id ORDER BY s.sort_order) AS specialty_names,
                (SELECT min(cs.starts_at) FROM consultation_slots cs WHERE cs.doctor_id = d.id AND cs.status = 'AVAILABLE' AND cs.starts_at > now()) AS next_available_at""";
    private static final String FROM = " FROM doctors d JOIN hospitals h ON h.id = d.hospital_id";

    private final JdbcClient jdbc;
    private final PagedQuery paged;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<DoctorCard> search(String q, String specialty, String hospitalSlug, String city, String language, Boolean featured, int page, int size) {
        SqlFilter filter = new SqlFilter().and("d.status = 'VERIFIED' AND h.status = 'VERIFIED'")
                .and("(d.search_vector @@ websearch_to_tsquery('english', :q) OR d.full_name ILIKE '%' || :q || '%' OR d.headline ILIKE '%' || :q || '%')", "q", q)
                .and("EXISTS (SELECT 1 FROM doctor_specialties ds JOIN specialties s ON s.id = ds.specialty_id WHERE ds.doctor_id = d.id AND s.slug = :specialty)", "specialty", specialty)
                .and("h.slug = :hospital", "hospital", hospitalSlug).and("h.city = :city", "city", city)
                .and(":language = ANY (d.languages)", "language", language).and("d.featured = :featured", "featured", featured);
        String order = StringUtils.hasText(q) ? "ts_rank(d.search_vector, websearch_to_tsquery('english', :q)) DESC, d.full_name" : "d.featured DESC, d.years_experience DESC, d.full_name";
        return paged.run(SELECT, FROM, filter, order, page, size, DoctorDirectoryServiceImpl::card);
    }

    @Override
    @Transactional(readOnly = true)
    public DoctorDetail detail(String slug) {
        return jdbc.sql(SELECT + FROM + " WHERE d.slug = :slug AND d.status = 'VERIFIED' AND h.status = 'VERIFIED'").param("slug", slug)
                .query((rs, n) -> {
                    DoctorCard card = card(rs, n);
                    List<TreatmentLink> treatments = jdbc.sql("""
                                    SELECT DISTINCT t.slug, t.name FROM hospital_treatments ht JOIN treatments t ON t.id = ht.treatment_id
                                    JOIN doctor_specialties ds ON ds.specialty_id = t.specialty_id JOIN doctors d ON d.id = ds.doctor_id AND d.hospital_id = ht.hospital_id
                                    WHERE d.id = :id AND ht.status = 'PUBLISHED' AND t.published ORDER BY t.name""").param("id", card.id())
                            .query((row, i) -> new TreatmentLink(row.getString(1), row.getString(2))).list();
                    return new DoctorDetail(card, rs.getString("bio"), Rows.strings(rs, "qualifications"), rs.getString("registration_council"),
                            rs.getString("registration_number"), Rows.instant(rs, "verified_at"), treatments);
                }).optional().orElseThrow(() -> ApiException.notFound("The doctor"));
    }

    private static DoctorCard card(ResultSet rs, int n) throws SQLException {
        return new DoctorCard(Rows.uuid(rs, "id"), rs.getString("slug"), rs.getString("full_name"), rs.getString("headline"), rs.getString("hospital_slug"),
                rs.getString("hospital_name"), rs.getString("city"), Rows.strings(rs, "specialty_names"), rs.getInt("years_experience"),
                Rows.strings(rs, "languages"), rs.getBigDecimal("consultation_fee_inr"), rs.getInt("consultation_minutes"),
                Rows.instant(rs, "next_available_at"), rs.getBoolean("featured"), rs.getBoolean("is_demo"));
    }
}
