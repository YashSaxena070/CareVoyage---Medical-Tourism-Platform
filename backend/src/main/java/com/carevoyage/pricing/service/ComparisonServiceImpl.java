package com.carevoyage.pricing.service;

import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.hospital.dto.HospitalDtos.PackageView;
import com.carevoyage.hospital.entity.PriceSource;
import com.carevoyage.hospital.repository.HospitalRepository;
import com.carevoyage.hospital.service.HospitalPackageService;
import com.carevoyage.pricing.dto.PricingDtos.BenchmarkView;
import com.carevoyage.pricing.dto.PricingDtos.Comparison;
import com.carevoyage.pricing.dto.PricingDtos.CostLine;
import com.carevoyage.pricing.dto.PricingDtos.CostRange;
import com.carevoyage.pricing.dto.PricingDtos.CountryView;
import com.carevoyage.pricing.dto.PricingDtos.HospitalEstimate;
import com.carevoyage.pricing.dto.PricingDtos.PriceEvidence;
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.dto.PricingDtos.Savings;
import com.carevoyage.pricing.dto.PricingDtos.TravelCosts;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.pricing.entity.Reliability;
import com.carevoyage.pricing.repository.CountryRepository;
import com.carevoyage.treatment.entity.Treatment;
import com.carevoyage.treatment.repository.TreatmentRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import tools.jackson.core.type.TypeReference;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/** Compares benchmarks and indicative packages. It never reads or shows a patient's quotation. */
@Service
@RequiredArgsConstructor
public class ComparisonServiceImpl implements ComparisonService {
    static final String DISCLAIMER = "These figures are market benchmarks and indicative hospital packages, not a quotation. "
            + "Only a hospital can quote, after a doctor has reviewed your case.";

    private final TreatmentRepository treatments;
    private final CountryRepository countries;
    private final HospitalRepository hospitals;
    private final BenchmarkService benchmarks;
    private final HospitalPackageService packages;
    private final ExchangeRateService rates;
    private final SettingsService settings;
    private final TravelCostService travelCosts;
    private final CatalogueCache cache;

    @Override
    @Transactional(readOnly = true)
    public Comparison compare(String treatmentSlug, String countryCode, String currency, String hospitalSlug, int companions) {
        int people = Math.clamp(companions, 0, 5);
        // An unknown hospital changes nothing, and invented names must not fill the cache
        String hospital = StringUtils.hasText(hospitalSlug) && hospitals.existsBySlug(hospitalSlug) ? hospitalSlug : null;
        String key = String.join(":", "compare", treatmentSlug, String.valueOf(countryCode), String.valueOf(currency), String.valueOf(hospital), String.valueOf(people));
        return cache.get(key, new TypeReference<>() {
        }, () -> calculate(treatmentSlug, countryCode, currency, hospital, people));
    }

    private Comparison calculate(String treatmentSlug, String countryCode, String currency, String hospitalSlug, int companions) {
        Treatment treatment = treatments.findBySlugAndPublishedTrue(treatmentSlug).orElseThrow(() -> ApiException.notFound("The treatment"));
        Country country = countries.findByIsoCodeAndActiveTrue(countryCode.toUpperCase(Locale.ROOT))
                .orElseThrow(() -> ApiException.badRequest("UNKNOWN_COUNTRY", "Choose a country from the list."));
        RateView rate = rates.latest(StringUtils.hasText(currency) ? currency : country.getCurrencyCode());
        List<BenchmarkView> all = benchmarks.forTreatment(treatment.getId());
        Optional<BenchmarkView> home = all.stream().filter(b -> b.countryCode().equals(country.getIsoCode())).findFirst();
        List<PackageView> offers = packages.published(treatment.getId(), hospitalSlug);

        CostRange india = null;
        PriceEvidence indiaEvidence = null;
        if (StringUtils.hasText(hospitalSlug) && !offers.isEmpty()) {
            PackageView offer = offers.getFirst();
            india = range(offer.priceMinInr(), offer.priceMaxInr(), rate);
            indiaEvidence = new PriceEvidence("HOSPITAL_PACKAGE", offer.hospitalName() + ", " + offer.packageName(), null,
                    offer.priceSource() == PriceSource.HOSPITAL_CONFIRMED ? Reliability.HIGH : offer.priceSource() == PriceSource.AGENCY_ESTIMATE ? Reliability.MEDIUM : Reliability.ILLUSTRATIVE,
                    offer.lastVerifiedOn(), "Indicative package range published by the hospital.", offer.demo());
        } else {
            Optional<BenchmarkView> market = all.stream().filter(b -> "IN".equals(b.countryCode())).findFirst();
            if (market.isPresent()) {
                india = range(market.get().minInr(), market.get().maxInr(), rate);
                indiaEvidence = evidence(market.get());
            }
        }

        int travellers = 1 + companions;
        TravelCosts travel = india == null ? null : travelCosts.forCountry(country.getId()).orElse(null);
        List<CostLine> extras = india == null ? List.of() : extras(treatment, travel, india, travellers, companions, rate);
        CostRange total = india == null ? null : range(
                extras.stream().map(l -> l.range().minInr()).reduce(india.minInr(), BigDecimal::add),
                extras.stream().map(l -> l.range().maxInr()).reduce(india.maxInr(), BigDecimal::add), rate);
        CostRange homeRange = home.map(b -> range(b.minInr(), b.maxInr(), rate)).orElse(null);
        List<HospitalEstimate> estimates = packages.published(treatment.getId(), null).stream()
                .map(p -> new HospitalEstimate(p.hospitalSlug(), p.hospitalName(), p.hospitalCity(), p.packageName(), p.stayDays(),
                        range(p.priceMinInr(), p.priceMaxInr(), rate), p.priceSource(), p.lastVerifiedOn(), p.demo())).toList();
        return new Comparison(treatment.getSlug(), treatment.getName(), CountryView.of(country), rate, travellers, homeRange,
                home.map(ComparisonServiceImpl::evidence).orElse(null), india, indiaEvidence,
                travel == null ? null : new PriceEvidence("TRAVEL_ESTIMATE", travel.sourceName(), null, travel.reliability(), travel.lastVerifiedOn(), null, travel.demo()), extras, total,
                homeRange == null || travel == null ? null : savings(homeRange, total, rate),
                estimates, treatment.getIndiaStayMinDays(), treatment.getIndiaStayMaxDays(), DISCLAIMER);
    }

    private List<CostLine> extras(Treatment t, TravelCosts travel, CostRange india, int travellers, int companions, RateView rate) {
        List<CostLine> lines = new ArrayList<>();
        if (travel != null) {
            BigDecimal people = BigDecimal.valueOf(travellers);
            lines.add(new CostLine("FLIGHTS", "Return flights", travellers + (travellers == 1 ? " traveller" : " travellers"), travellers, travellers,
                    range(travel.flightMinInr().multiply(people), travel.flightMaxInr().multiply(people), rate)));
            BigDecimal visa = travel.visaInr().multiply(people);
            lines.add(new CostLine("VISA", "Medical visa", "Government fee estimate per traveller", travellers, travellers, range(visa, visa, rate)));
            // A companion needs a room for the whole journey, a patient alone only outside the hospital
            int minNights = companions > 0 ? t.getIndiaStayMinDays() : Math.max(0, t.getIndiaStayMinDays() - t.getHospitalStayMinDays());
            int maxNights = companions > 0 ? t.getIndiaStayMaxDays() : Math.max(0, t.getIndiaStayMaxDays() - t.getHospitalStayMaxDays());
            int rooms = (travellers + 1) / 2;
            lines.add(new CostLine("STAY", "Accommodation", Math.min(minNights, maxNights) + " to " + Math.max(minNights, maxNights) + " nights, " + rooms + (rooms == 1 ? " room" : " rooms"),
                    Math.min(minNights, maxNights), Math.max(minNights, maxNights),
                    range(travel.stayNightMinInr().multiply(BigDecimal.valueOf((long) Math.min(minNights, maxNights) * rooms)),
                            travel.stayNightMaxInr().multiply(BigDecimal.valueOf((long) Math.max(minNights, maxNights) * rooms)), rate)));
        }
        lines.add(new CostLine("AGENCY_FEE", "CareVoyage service fee", "Shown and invoiced separately from hospital charges, tax included", null, null,
                range(agencyFee(india.minInr()), agencyFee(india.maxInr()), rate)));
        return lines;
    }

    private BigDecimal agencyFee(BigDecimal treatmentInr) {
        BigDecimal fee = treatmentInr.multiply(settings.number("pricing.agency_fee_percent")).movePointLeft(2)
                .max(settings.number("pricing.agency_fee_min_inr")).min(settings.number("pricing.agency_fee_max_inr"));
        return fee.multiply(BigDecimal.ONE.add(settings.number("pricing.agency_tax_percent").movePointLeft(2))).setScale(2, RoundingMode.HALF_UP);
    }

    private Savings savings(CostRange home, CostRange total, RateView rate) {
        BigDecimal two = BigDecimal.valueOf(2);
        BigDecimal homeMiddle = home.minInr().add(home.maxInr()).divide(two, 2, RoundingMode.HALF_UP);
        BigDecimal typical = homeMiddle.subtract(total.minInr().add(total.maxInr()).divide(two, 2, RoundingMode.HALF_UP));
        BigDecimal low = home.minInr().subtract(total.maxInr());
        BigDecimal high = home.maxInr().subtract(total.minInr());
        int percent = typical.multiply(BigDecimal.valueOf(100)).divide(homeMiddle, 0, RoundingMode.HALF_UP).intValue();
        return new Savings(typical.signum() > 0, typical, rates.fromInr(typical, rate), percent, low, high, rates.fromInr(low, rate), rates.fromInr(high, rate));
    }

    private CostRange range(BigDecimal minInr, BigDecimal maxInr, RateView rate) {
        return new CostRange(minInr, maxInr, rates.fromInr(minInr, rate), rates.fromInr(maxInr, rate));
    }

    private static PriceEvidence evidence(BenchmarkView b) {
        return new PriceEvidence("MARKET_BENCHMARK", b.sourceName(), b.sourceUrl(), b.reliability(), b.lastVerifiedOn(), b.notes(), b.demo());
    }
}
