package com.carevoyage.accommodation.repository;

import com.carevoyage.accommodation.entity.Accommodation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AccommodationRepository extends JpaRepository<Accommodation, UUID> {
}
