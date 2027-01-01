package com.carevoyage.hospital.service;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.storage.ObjectStorage;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.doctor.service.DoctorDirectoryService;
import com.carevoyage.hospital.dto.HospitalDtos.AccreditationView;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalCard;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalDetail;
import com.carevoyage.hospital.dto.HospitalDtos.ImageView;
import com.carevoyage.hospital.entity.AccreditationStatus;
import com.carevoyage.travel.service.MapService;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class HospitalDirectoryServiceImpl implements HospitalDirectoryService {
    private static final String SELECT = """
            SELECT h.*,
                ARRAY(SELECT s.name FROM hospital_specialties hs JOIN specialties s ON s.id = hs.specialty_id
                      WHERE hs.hospital_id = h.id ORDER BY s.sort_order) AS specialty_names,
                ARRAY(SELECT a.body FROM hospital_accreditations a WHERE a.hospital_id = h.id AND a.status = 'VERIFIED'
                      AND a.valid_until >= CURRENT_DATE ORDER BY a.body) AS accreditation_bodies,
                (SELECT count(*) FROM doctors d WHERE d.hospital_id = h.id AND d.status = 'VERIFIED') AS doctor_count,
                (SELECT count(*) FROM hospital_treatments ht WHERE ht.hospital_id = h.id AND ht.status = 'PUBLISHED') AS package_count,
                (SELECT i.id FROM hospital_images i WHERE i.hospital_id = h.id ORDER BY i.sort_order, i.created_at LIMIT 1) AS cover_image_id""";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final HospitalPackageService packages;
    private final DoctorDirectoryService doctors;
    private final ObjectStorage storage;
    private final MapService map;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<HospitalCard> search(String q, String city, String specialty, String treatment, Boolean featured, int page, int size) {
        SqlFilter filter = new SqlFilter().and("h.status = 'VERIFIED'")
                .and("(h.search_vector @@ websearch_to_tsquery('english', :q) OR h.name ILIKE '%' || :q || '%' OR h.city ILIKE '%' || :q || '%')", "q", q)
                .and("h.city = :city", "city", city)
                .and("EXISTS (SELECT 1 FROM hospital_specialties hs JOIN specialties s ON s.id = hs.specialty_id WHERE hs.hospital_id = h.id AND s.slug = :specialty)", "specialty", specialty)
                .and("EXISTS (SELECT 1 FROM hospital_treatments ht JOIN treatments t ON t.id = ht.treatment_id WHERE ht.hospital_id = h.id AND ht.status = 'PUBLISHED' AND t.slug = :treatment)", "treatment", treatment)
                .and("h.featured = :featured", "featured", featured);
        String order = StringUtils.hasText(q) ? "ts_rank(h.search_vector, websearch_to_tsquery('english', :q)) DESC, h.name" : "h.featured DESC, h.name";
        return paged.run(SELECT, " FROM hospitals h", filter, order, page, size, HospitalDirectoryServiceImpl::card);
    }

    @Override
    @Transactional(readOnly = true)
    public HospitalDetail detail(String slug) {
        return jdbc.sql(SELECT + " FROM hospitals h WHERE h.slug = :slug AND h.status = 'VERIFIED'").param("slug", slug)
                .query((rs, n) -> {
                    HospitalCard card = card(rs, n);
                    return new HospitalDetail(card, rs.getString("description"), rs.getString("address"), rs.getString("contact_email"),
                            rs.getString("contact_phone"), rs.getString("website"), Rows.strings(rs, "facilities"), accreditations(card),
                            packages.publishedByHospital(card.id()), doctors.search(null, null, card.slug(), null, null, null, 0, 50).items(), images(card.id()), map.aroundHospital(card.id()));
                }).optional().orElseThrow(() -> ApiException.notFound("The hospital"));
    }

    private List<AccreditationView> accreditations(HospitalCard h) {
        return jdbc.sql("SELECT * FROM hospital_accreditations WHERE hospital_id = :id AND status = 'VERIFIED' AND valid_until >= CURRENT_DATE ORDER BY body").param("id", h.id())
                .query((rs, n) -> new AccreditationView(Rows.uuid(rs, "id"), h.id(), h.name(), rs.getString("body"), rs.getString("certificate_number"),
                        Rows.date(rs, "valid_from"), Rows.date(rs, "valid_until"), AccreditationStatus.VERIFIED, Rows.instant(rs, "verified_at"))).list();
    }

    private List<ImageView> images(UUID hospitalId) {
        return jdbc.sql("SELECT id, caption FROM hospital_images WHERE hospital_id = :id ORDER BY sort_order, created_at").param("id", hospitalId)
                .query((rs, n) -> new ImageView(Rows.uuid(rs, "id"), rs.getString("caption"))).list();
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> cities() {
        return jdbc.sql("SELECT DISTINCT city FROM hospitals WHERE status = 'VERIFIED' ORDER BY city").query(String.class).list();
    }

    @Override
    @Transactional(readOnly = true)
    public Photo photo(UUID id) {
        return jdbc.sql("SELECT i.storage_key, i.content_type FROM hospital_images i JOIN hospitals h ON h.id = i.hospital_id WHERE i.id = :id AND h.status = 'VERIFIED'").param("id", id)
                .query((rs, n) -> new Photo(storage.get(rs.getString("storage_key")), rs.getString("content_type"))).optional().orElseThrow(() -> ApiException.notFound("The photo"));
    }

    private static HospitalCard card(ResultSet rs, int n) throws SQLException {
        return new HospitalCard(Rows.uuid(rs, "id"), rs.getString("slug"), rs.getString("name"), rs.getString("city"), rs.getString("state"),
                rs.getString("summary"), Rows.strings(rs, "specialty_names"), Rows.strings(rs, "accreditation_bodies"), Rows.integer(rs, "bed_count"),
                Rows.integer(rs, "established_year"), rs.getString("nearest_airport"), Rows.integer(rs, "airport_distance_km"),
                Rows.strings(rs, "languages"), rs.getInt("doctor_count"), rs.getInt("package_count"), rs.getBoolean("featured"),
                rs.getBoolean("is_demo"), Rows.instant(rs, "verified_at"), Rows.uuid(rs, "cover_image_id"));
    }
}
