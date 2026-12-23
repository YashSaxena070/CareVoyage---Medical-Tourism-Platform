package com.carevoyage.pricing.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.pricing.dto.PricingDtos.TravelCostRequest;
import com.carevoyage.pricing.dto.PricingDtos.TravelCostView;
import com.carevoyage.pricing.dto.PricingDtos.TravelCosts;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.pricing.entity.Reliability;
import com.carevoyage.pricing.repository.CountryRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TravelCostServiceImpl implements TravelCostService {
    private static final String INDIA = "IN";

    private final JdbcClient jdbc;
    private final CountryRepository countries;
    private final CatalogueCache cache;
    private final AuditService audit;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<TravelCostView> all() {
        return jdbc.sql("""
                        SELECT c.iso_code, c.name, c.source_market, e.* FROM countries c LEFT JOIN travel_cost_estimates e ON e.country_id = c.id
                        WHERE c.active AND c.iso_code <> :india ORDER BY c.sort_order""")
                .param("india", INDIA)
                .query((rs, n) -> new TravelCostView(rs.getString("iso_code"), rs.getString("name"), rs.getBoolean("source_market"), rs.getObject("country_id") == null ? null : costs(rs, n))).list();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<TravelCosts> forCountry(UUID countryId) {
        return jdbc.sql("SELECT * FROM travel_cost_estimates WHERE country_id = :id").param("id", countryId).query(TravelCostServiceImpl::costs).optional();
    }

    private static TravelCosts costs(ResultSet rs, int n) throws SQLException {
        return new TravelCosts(rs.getBigDecimal("flight_min_inr"), rs.getBigDecimal("flight_max_inr"), rs.getBigDecimal("visa_inr"), rs.getBigDecimal("stay_night_min_inr"),
                rs.getBigDecimal("stay_night_max_inr"), rs.getString("source_name"), Rows.enumeration(rs, "reliability", Reliability.class), Rows.date(rs, "last_verified_on"), rs.getBoolean("is_demo"));
    }

    @Override
    @Transactional
    public TravelCostView save(String countryCode, TravelCostRequest r, AuthUser actor) {
        range(r.flightMinInr(), r.flightMaxInr());
        range(r.stayNightMinInr(), r.stayNightMaxInr());
        if (r.reliability() != Reliability.ILLUSTRATIVE && r.lastVerifiedOn() == null) {
            throw ApiException.badRequest("SOURCE_REQUIRED", "Name the date on which you checked the source, or mark the figures as illustrative.");
        }
        if (r.lastVerifiedOn() != null && r.lastVerifiedOn().isAfter(LocalDate.now(clock))) {
            throw ApiException.badRequest("INVALID_DATE", "The verification date cannot be in the future.");
        }
        Country country = countries.findByIsoCodeAndActiveTrue(countryCode.toUpperCase(Locale.ROOT)).filter(c -> !INDIA.equals(c.getIsoCode()))
                .orElseThrow(() -> ApiException.badRequest("UNKNOWN_COUNTRY", "Choose a country from the list."));
        UUID id = jdbc.sql("""
                        INSERT INTO travel_cost_estimates (id, country_id, flight_min_inr, flight_max_inr, visa_inr, stay_night_min_inr, stay_night_max_inr, source_name, reliability, last_verified_on, is_demo)
                        VALUES (gen_random_uuid(), :country, :flightMin, :flightMax, :visa, :nightMin, :nightMax, :source, :reliability, :checked, false)
                        ON CONFLICT (country_id) DO UPDATE SET flight_min_inr = excluded.flight_min_inr, flight_max_inr = excluded.flight_max_inr, visa_inr = excluded.visa_inr,
                            stay_night_min_inr = excluded.stay_night_min_inr, stay_night_max_inr = excluded.stay_night_max_inr, source_name = excluded.source_name,
                            reliability = excluded.reliability, last_verified_on = excluded.last_verified_on, is_demo = false, updated_at = now()
                        RETURNING id""")
                .param("country", country.getId()).param("flightMin", r.flightMinInr()).param("flightMax", r.flightMaxInr()).param("visa", r.visaInr())
                .param("nightMin", r.stayNightMinInr()).param("nightMax", r.stayNightMaxInr()).param("source", r.sourceName().trim()).param("reliability", r.reliability().name())
                .param("checked", r.lastVerifiedOn()).query(UUID.class).single();
        audit.record(actor, "TRAVEL_COSTS_SAVED", "travel_cost_estimate", id, null, country.getName() + ": flight " + r.flightMinInr() + " to " + r.flightMaxInr() + " INR, visa " + r.visaInr()
                + " INR, night " + r.stayNightMinInr() + " to " + r.stayNightMaxInr() + " INR (" + r.reliability() + ")");
        cache.changed();
        return new TravelCostView(country.getIsoCode(), country.getName(), country.isSourceMarket(), forCountry(country.getId()).orElseThrow());
    }

    private static void range(BigDecimal min, BigDecimal max) {
        if (max.compareTo(min) < 0) {
            throw ApiException.badRequest("INVALID_RANGE", "The highest price cannot be below the lowest price.");
        }
    }
}
