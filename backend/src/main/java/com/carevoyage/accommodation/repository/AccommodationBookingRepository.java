package com.carevoyage.accommodation.repository;

import com.carevoyage.accommodation.entity.AccommodationBooking;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AccommodationBookingRepository extends JpaRepository<AccommodationBooking, UUID> {
}
