package com.carevoyage.doctor.repository;

import com.carevoyage.doctor.entity.Doctor;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface DoctorRepository extends JpaRepository<Doctor, UUID> {
    boolean existsBySlug(String slug);

    Optional<Doctor> findByIdAndHospitalId(UUID id, UUID hospitalId);
}
