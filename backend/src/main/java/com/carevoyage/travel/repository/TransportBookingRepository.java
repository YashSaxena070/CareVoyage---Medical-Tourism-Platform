package com.carevoyage.travel.repository;

import com.carevoyage.travel.entity.TransportBooking;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface TransportBookingRepository extends JpaRepository<TransportBooking, UUID> {
}
