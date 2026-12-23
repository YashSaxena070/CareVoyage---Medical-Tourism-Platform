package com.carevoyage.pricing.service;

import com.carevoyage.common.cache.CatalogueCache;
import com.carevoyage.common.cache.JsonCache;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.job.JobLock;
import com.carevoyage.common.persistence.AfterCommit;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.pricing.dto.PricingDtos.RateView;
import com.carevoyage.pricing.dto.PricingDtos;
import com.carevoyage.pricing.entity.CurrencyRate;
import com.carevoyage.pricing.repository.CurrencyRateRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ExchangeRateServiceImpl implements ExchangeRateService {
    private static final String CACHE_KEY = "exchange-rates";
    private static final String FALLBACK_PROVIDER = "Built-in fallback, not live";
    private static final BigDecimal MAX_CHANGE = new BigDecimal("0.25");
    private static final Set<String> SUPPORTED = Set.of(PricingDtos.CURRENCIES.split("\\|"));

    private final CurrencyRateRepository rates;
    private final RestClient.Builder http;
    private final JsonCache cache;
    private final CatalogueCache catalogue;
    private final CareVoyageProperties properties;
    private final JobLock lock;
    private final Clock clock;

    @Override
    public List<RateView> latest() {
        return cache.getOrLoad(CACHE_KEY, new TypeReference<>() {
        }, Duration.ofMinutes(5), () -> rates.findLatest().stream().map(this::view).toList());
    }

    @Override
    public RateView latest(String currency) {
        return latest().stream().filter(r -> r.currency().equalsIgnoreCase(currency)).findFirst()
                .orElseThrow(() -> ApiException.badRequest("UNKNOWN_CURRENCY", "This currency is not supported."));
    }

    @Override
    public BigDecimal fromInr(BigDecimal inr, RateView rate) {
        return inr == null ? null : inr.multiply(rate.rate()).setScale(2, RoundingMode.HALF_UP);
    }

    @Override
    public BigDecimal toInr(BigDecimal amount, String currency) {
        return amount == null ? null : amount.divide(latest(currency).rate(), 2, RoundingMode.HALF_UP);
    }

    private RateView view(CurrencyRate r) {
        boolean base = "INR".equals(r.getQuoteCurrency());
        Instant oldest = clock.instant().minus(properties.exchangeRates().maxAge().multipliedBy(4));
        boolean live = base || (!FALLBACK_PROVIDER.equals(r.getProvider()) && r.getFetchedAt().isAfter(oldest));
        return new RateView(r.getQuoteCurrency(), r.getRate(), r.getProvider(), r.getFetchedAt(), live);
    }

    @Scheduled(initialDelayString = "PT5S", fixedDelayString = "PT30M")
    void refreshWhenOld() {
        if (properties.exchangeRates().refreshEnabled()) {
            lock.runExclusive("exchange-rates", () -> {
                Instant limit = clock.instant().minus(properties.exchangeRates().maxAge());
                boolean old = rates.findLatest().stream().filter(r -> !"INR".equals(r.getQuoteCurrency())).anyMatch(r -> r.getFetchedAt().isBefore(limit));
                if (old) {
                    refresh();
                }
            });
        }
    }

    @Override
    @Transactional
    public List<RateView> refresh() {
        JsonNode reply;
        try {
            reply = http.clone().build().get().uri(properties.exchangeRates().url()).retrieve().body(JsonNode.class);
        } catch (RestClientException e) {
            log.warn("Exchange rates could not be fetched: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "RATE_PROVIDER_UNAVAILABLE", "The exchange rate provider did not answer. The last known rates stay active.");
        }
        if (reply == null || !"INR".equals(reply.path("base_code").asString("")) || !reply.path("rates").isObject()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "RATE_PROVIDER_INVALID", "The exchange rate provider sent an unexpected answer. The last known rates stay active.");
        }
        Map<String, CurrencyRate> current = rates.findLatest().stream().collect(Collectors.toMap(CurrencyRate::getQuoteCurrency, r -> r));
        for (String currency : SUPPORTED) {
            BigDecimal next = reply.path("rates").path(currency).decimalValue(BigDecimal.ZERO);
            if (!"INR".equals(currency) && acceptable(currency, next, current.get(currency))) {
                CurrencyRate rate = new CurrencyRate();
                rate.setQuoteCurrency(currency);
                rate.setRate(next.setScale(10, RoundingMode.HALF_UP));
                rate.setProvider(properties.exchangeRates().providerName());
                rate.setFetchedAt(clock.instant());
                rates.save(rate);
            }
        }
        rates.flush();
        AfterCommit.run(() -> cache.evict(CACHE_KEY));
        catalogue.changed();
        return rates.findLatest().stream().map(this::view).toList();
    }

    /** A sudden jump is far more likely to be bad data than a real market move, so a person has to look at it. */
    private static boolean acceptable(String currency, BigDecimal next, CurrencyRate current) {
        if (next.signum() <= 0) {
            log.error("Exchange rate for {} is missing in the provider answer", currency);
            return false;
        }
        if (current == null || FALLBACK_PROVIDER.equals(current.getProvider())) {
            return true;
        }
        BigDecimal change = next.subtract(current.getRate()).abs().divide(current.getRate(), 6, RoundingMode.HALF_UP);
        if (change.compareTo(MAX_CHANGE) > 0) {
            log.error("Exchange rate for {} changed by more than 25 percent and was not stored", currency);
            return false;
        }
        return true;
    }
}
