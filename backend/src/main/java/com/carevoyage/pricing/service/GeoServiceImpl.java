package com.carevoyage.pricing.service;

import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.pricing.dto.PricingDtos.CountryView;
import com.carevoyage.pricing.dto.PricingDtos.VisitorContext;
import com.carevoyage.pricing.entity.Country;
import com.carevoyage.pricing.repository.CountryRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import java.io.File;
import java.io.IOException;
import java.net.InetAddress;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class GeoServiceImpl implements GeoService {
    private static final Set<String> LANGUAGES = Set.of("en", "fr", "de", "ar");

    private final CareVoyageProperties properties;
    private final CountryRepository countries;
    private com.maxmind.geoip2.DatabaseReader database;

    @PostConstruct
    void openDatabase() {
        String path = properties.geo().maxmindDatabase();
        if (StringUtils.hasText(path)) {
            try {
                database = new com.maxmind.geoip2.DatabaseReader.Builder(new File(path)).build();
            } catch (IOException e) {
                log.error("The MaxMind database {} could not be opened. Country detection falls back to the browser language.", path);
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public VisitorContext detect(HttpServletRequest request) {
        List<Locale> locales = Collections.list(request.getLocales());
        String detectedBy = "CDN";
        Optional<Country> country = byHeader(request);
        if (country.isEmpty()) {
            detectedBy = "IP_DATABASE";
            country = byAddress(request.getRemoteAddr());
        }
        if (country.isEmpty()) {
            detectedBy = "BROWSER_LANGUAGE";
            country = request.getHeader(HttpHeaders.ACCEPT_LANGUAGE) == null ? Optional.empty()
                    : locales.stream().map(Locale::getCountry).filter(StringUtils::hasText).map(countries::findByIsoCodeAndActiveTrue).flatMap(Optional::stream).findFirst();
        }
        if (country.isEmpty()) {
            detectedBy = "DEFAULT";
            country = countries.findByIsoCodeAndActiveTrue(properties.geo().defaultCountry());
        }
        Country found = country.orElseThrow(() -> new IllegalStateException("The default country is not in the countries table"));
        String language = request.getHeader(HttpHeaders.ACCEPT_LANGUAGE) == null ? found.getDefaultLanguage()
                : locales.stream().map(Locale::getLanguage).filter(LANGUAGES::contains).findFirst().orElse(found.getDefaultLanguage());
        return new VisitorContext(CountryView.of(found), found.getCurrencyCode(), language, detectedBy);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CountryView> countries() {
        return countries.findByActiveTrueOrderBySortOrderAscNameAsc().stream().map(CountryView::of).toList();
    }

    private Optional<Country> byHeader(HttpServletRequest request) {
        String header = properties.geo().countryHeader();
        String value = StringUtils.hasText(header) ? request.getHeader(header) : null;
        return value == null || value.length() != 2 ? Optional.empty() : countries.findByIsoCodeAndActiveTrue(value.toUpperCase(Locale.ROOT));
    }

    private Optional<Country> byAddress(String address) {
        if (database == null) {
            return Optional.empty();
        }
        try {
            return database.tryCountry(InetAddress.getByName(address)).map(r -> r.country().isoCode()).flatMap(countries::findByIsoCodeAndActiveTrue);
        } catch (IOException | com.maxmind.geoip2.exception.GeoIp2Exception e) {
            log.debug("No country for this address: {}", e.getMessage());
            return Optional.empty();
        }
    }
}
