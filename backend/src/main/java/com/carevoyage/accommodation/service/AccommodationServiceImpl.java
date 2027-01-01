package com.carevoyage.accommodation.service;

import com.carevoyage.accommodation.dto.AccommodationDtos.AccommodationRequest;
import com.carevoyage.accommodation.dto.AccommodationDtos.AccommodationView;
import com.carevoyage.accommodation.entity.Accommodation;
import com.carevoyage.accommodation.entity.StayType;
import com.carevoyage.accommodation.repository.AccommodationRepository;
import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.hospital.repository.HospitalRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AccommodationServiceImpl implements AccommodationService {
    private final AccommodationRepository accommodations;
    private final HospitalRepository hospitals;
    private final AuditService audit;
    private final JdbcClient jdbc;

    @Override
    @Transactional(readOnly = true)
    public List<AccommodationView> search(String city, UUID nearHospitalId, StayType type, Integer guests, boolean stepFree, boolean includeInactive) {
        SqlFilter filter = new SqlFilter().and("lower(a.city) = lower(:city)", "city", city).and("a.near_hospital_id = :hospital", "hospital", nearHospitalId)
                .and("a.stay_type = :type", "type", type).and("a.max_guests >= :guests", "guests", guests);
        if (stepFree) {
            filter.and("a.wheelchair_accessible");
        }
        if (!includeInactive) {
            filter.and("a.active");
        }
        return jdbc.sql("SELECT a.*, h.name AS hospital_name FROM accommodations a LEFT JOIN hospitals h ON h.id = a.near_hospital_id" + filter.where()
                        + " ORDER BY a.city, a.distance_km NULLS LAST, a.nightly_rate_inr LIMIT 200").params(filter.params())
                .query((rs, n) -> new AccommodationView(Rows.uuid(rs, "id"), rs.getString("name"), Rows.enumeration(rs, "stay_type", StayType.class), rs.getString("city"), rs.getString("address"),
                        Rows.uuid(rs, "near_hospital_id"), rs.getString("hospital_name"), rs.getBigDecimal("distance_km"), rs.getBigDecimal("nightly_rate_inr"), rs.getInt("max_guests"),
                        Rows.strings(rs, "amenities"), rs.getBoolean("wheelchair_accessible"), rs.getBoolean("active"), rs.getBoolean("is_demo"), Rows.position(rs))).list();
    }

    @Override
    @Transactional
    public AccommodationView save(AuthUser me, UUID id, AccommodationRequest r) {
        Accommodation a = id == null ? new Accommodation() : accommodations.findById(id).orElseThrow(() -> ApiException.notFound("The accommodation"));
        if (r.nearHospitalId() != null && !hospitals.existsById(r.nearHospitalId())) {
            throw ApiException.badRequest("UNKNOWN_HOSPITAL", "Choose a hospital from the list.");
        }
        a.setName(r.name().trim());
        a.setStayType(r.type());
        a.setCity(r.city().trim());
        a.setAddress(r.address().trim());
        a.setNearHospitalId(r.nearHospitalId());
        a.setDistanceKm(r.distanceKm());
        a.setPosition(r.position());
        a.setNightlyRateInr(r.nightlyRateInr());
        a.setMaxGuests(r.maxGuests());
        a.setAmenities(new ArrayList<>(r.amenities()));
        a.setWheelchairAccessible(r.wheelchairAccessible());
        a.setActive(r.active());
        accommodations.saveAndFlush(a);
        audit.record(me, id == null ? "ACCOMMODATION_ADDED" : "ACCOMMODATION_CHANGED", "accommodation", a.getId(), null, a.getName() + ", " + a.getCity());
        return search(null, null, null, null, false, true).stream().filter(x -> x.id().equals(a.getId())).findFirst().orElseThrow();
    }
}
