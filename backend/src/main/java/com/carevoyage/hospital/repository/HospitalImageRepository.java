package com.carevoyage.hospital.repository;

import com.carevoyage.hospital.entity.HospitalImage;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface HospitalImageRepository extends JpaRepository<HospitalImage, UUID> {
    Optional<HospitalImage> findByIdAndHospitalId(UUID id, UUID hospitalId);

    int countByHospitalId(UUID hospitalId);
}
