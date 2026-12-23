package com.carevoyage.hospital.repository;

import com.carevoyage.hospital.entity.HospitalPackage;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface HospitalPackageRepository extends JpaRepository<HospitalPackage, UUID> {
    Optional<HospitalPackage> findByIdAndHospitalId(UUID id, UUID hospitalId);
}
