package com.carevoyage.travel.repository;

import com.carevoyage.travel.entity.TravelBooking;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface TravelBookingRepository extends JpaRepository<TravelBooking, UUID> {
}
