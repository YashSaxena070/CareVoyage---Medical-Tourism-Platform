package com.carevoyage.inquiry.repository;

import com.carevoyage.inquiry.entity.InquiryHospital;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InquiryHospitalRepository extends JpaRepository<InquiryHospital, UUID> {
    List<InquiryHospital> findByInquiryIdOrderByCreatedAt(UUID inquiryId);

    Optional<InquiryHospital> findByInquiryIdAndHospitalId(UUID inquiryId, UUID hospitalId);
}
