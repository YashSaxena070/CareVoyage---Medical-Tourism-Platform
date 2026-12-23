package com.carevoyage.travel.repository;

import com.carevoyage.travel.entity.TravelItinerary;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TravelItineraryRepository extends JpaRepository<TravelItinerary, UUID> {
    Optional<TravelItinerary> findByPatientId(UUID patientId);
}
