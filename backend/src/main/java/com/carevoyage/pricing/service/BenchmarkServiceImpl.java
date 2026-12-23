package com.carevoyage.pricing.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkRequest;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkView;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.pricing.entity.Reliability;
import com.carevoyage.pricing.entity.TreatmentBenchmark;
import com.carevoyage.pricing.repository.CountryRepository;
import com.carevoyage.pricing.repository.TreatmentBenchmarkRepository;
import com.carevoyage.treatment.entity.Treatment;
import com.carevoyage.treatment.repository.TreatmentRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BenchmarkServiceImpl implements BenchmarkService {
    private static final String SELECT = "SELECT b.*, t.slug AS treatment_slug, t.name AS treatment_name, c.iso_code, c.name AS country_name";
    private static final String FROM = " FROM treatment_benchmarks b JOIN treatments t ON t.id = b.treatment_id JOIN countries c ON c.id = b.country_id";

    private final JdbcClient jdbc;
    private final PagedQuery paged;
    private final TreatmentBenchmarkRepository benchmarks;
    private final TreatmentRepository treatments;
    private final CountryRepository countries;
    private final ExchangeRateService rates;
    private final CatalogueCache cache;
    private final AuditService audit;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<BenchmarkView> forTreatment(UUID treatmentId) {
        return jdbc.sql(SELECT + FROM + " WHERE b.treatment_id = :id ORDER BY c.sort_order").param("id", treatmentId).query(this::view).list();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<BenchmarkView> search(String treatmentSlug, String countryCode, Reliability reliability, int page, int size) {
        SqlFilter filter = new SqlFilter().and("t.slug = :treatment", "treatment", treatmentSlug)
                .and("c.iso_code = :country", "country", countryCode).and("b.reliability = :reliability", "reliability", reliability);
        return paged.run(SELECT, FROM, filter, "t.name, c.sort_order", page, size, this::view);
    }

    private BenchmarkView view(ResultSet rs, int n) throws SQLException {
        String currency = rs.getString("currency_code");
        BigDecimal min = rs.getBigDecimal("amount_min");
        BigDecimal max = rs.getBigDecimal("amount_max");
        return new BenchmarkView(Rows.uuid(rs, "id"), rs.getString("treatment_slug"), rs.getString("treatment_name"), rs.getString("iso_code"),
                rs.getString("country_name"), min, max, currency, rates.toInr(min, currency), rates.toInr(max, currency), rs.getString("source_name"),
                rs.getString("source_url"), Rows.enumeration(rs, "reliability", Reliability.class), Rows.date(rs, "last_verified_on"),
                rs.getString("notes"), rs.getBoolean("is_demo"));
    }

    @Override
    @Transactional
    public BenchmarkView save(BenchmarkRequest r, AuthUser actor) {
        if (r.amountMax().compareTo(r.amountMin()) < 0) {
            throw ApiException.badRequest("INVALID_RANGE", "The highest price cannot be below the lowest price.");
        }
        if (r.reliability() != Reliability.ILLUSTRATIVE && (!StringUtils.hasText(r.sourceName()) || r.lastVerifiedOn() == null)) {
            throw ApiException.badRequest("SOURCE_REQUIRED", "Name the source and the date you checked it, or mark the price as illustrative.");
        }
        if (r.lastVerifiedOn() != null && r.lastVerifiedOn().isAfter(LocalDate.now(clock))) {
            throw ApiException.badRequest("INVALID_DATE", "The verification date cannot be in the future.");
        }
        Treatment treatment = treatments.findBySlug(r.treatmentSlug()).orElseThrow(() -> ApiException.notFound("The treatment"));
        Country country = countries.findByIsoCodeAndActiveTrue(r.countryCode().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.badRequest("UNKNOWN_COUNTRY", "Choose a country from the list."));
        TreatmentBenchmark b = benchmarks.findByTreatmentIdAndCountryId(treatment.getId(), country.getId()).orElseGet(TreatmentBenchmark::new);
        b.setTreatment(treatment);
        b.setCountry(country);
        b.setAmountMin(r.amountMin());
        b.setAmountMax(r.amountMax());
        b.setCurrencyCode(r.currency());
        b.setSourceName(StringUtils.hasText(r.sourceName()) ? r.sourceName().trim() : null);
        b.setSourceUrl(StringUtils.hasText(r.sourceUrl()) ? r.sourceUrl().trim() : null);
        b.setReliability(r.reliability());
        b.setLastVerifiedOn(r.lastVerifiedOn());
        b.setNotes(r.notes());
        b.setDemo(false);
        benchmarks.saveAndFlush(b);
        audit.record(actor, "BENCHMARK_SAVED", "treatment_benchmark", b.getId(), null,
                treatment.getName() + ", " + country.getName() + ": " + r.amountMin() + " to " + r.amountMax() + " " + r.currency() + " (" + r.reliability() + ")");
        cache.changed();
        return jdbc.sql(SELECT + FROM + " WHERE b.id = :id").param("id", b.getId()).query(this::view).single();
    }
}
