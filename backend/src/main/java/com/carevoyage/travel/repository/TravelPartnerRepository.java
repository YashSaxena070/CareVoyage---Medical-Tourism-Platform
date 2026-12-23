package com.carevoyage.travel.repository;

import com.carevoyage.travel.entity.TravelPartner;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface TravelPartnerRepository extends JpaRepository<TravelPartner, UUID> {
}
