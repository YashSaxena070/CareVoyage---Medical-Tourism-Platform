package com.carevoyage.hospital.repository;

import com.carevoyage.hospital.entity.HospitalAccreditation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface HospitalAccreditationRepository extends JpaRepository<HospitalAccreditation, UUID> {
    Optional<HospitalAccreditation> findByIdAndHospitalId(UUID id, UUID hospitalId);
}
