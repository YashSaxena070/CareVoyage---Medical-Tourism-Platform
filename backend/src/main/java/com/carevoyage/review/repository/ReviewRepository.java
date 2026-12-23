package com.carevoyage.review.repository;

import com.carevoyage.review.entity.Review;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ReviewRepository extends JpaRepository<Review, UUID> {
    boolean existsByPatientIdAndHospitalId(UUID patientId, UUID hospitalId);
}
