package com.carevoyage.pricing.repository;

import com.carevoyage.pricing.entity.Country;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CountryRepository extends JpaRepository<Country, UUID> {
    Optional<Country> findByIsoCodeAndActiveTrue(String isoCode);

    List<Country> findByActiveTrueOrderBySortOrderAscNameAsc();
}
