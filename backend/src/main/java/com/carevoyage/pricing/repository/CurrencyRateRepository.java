package com.carevoyage.pricing.repository;

import com.carevoyage.pricing.entity.CurrencyRate;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface CurrencyRateRepository extends JpaRepository<CurrencyRate, UUID> {
    @Query(value = "SELECT DISTINCT ON (quote_currency) * FROM currency_rates ORDER BY quote_currency, fetched_at DESC", nativeQuery = true)
    List<CurrencyRate> findLatest();
}
