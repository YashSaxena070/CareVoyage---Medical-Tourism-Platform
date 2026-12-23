package com.carevoyage.consultation.repository;

import com.carevoyage.consultation.entity.ConsultationSlot;
import com.carevoyage.consultation.entity.SlotStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ConsultationSlotRepository extends JpaRepository<ConsultationSlot, UUID> {
    @Query("select s from ConsultationSlot s where s.doctorId = :doctorId and s.status <> com.carevoyage.consultation.entity.SlotStatus.CANCELLED and s.endsAt > :from and s.startsAt < :to order by s.startsAt")
    List<ConsultationSlot> findInRange(@Param("doctorId") UUID doctorId, @Param("from") Instant from, @Param("to") Instant to);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from ConsultationSlot s where s.id in :ids")
    List<ConsultationSlot> findForUpdate(@Param("ids") Collection<UUID> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from ConsultationSlot s where s.consultationId = :id order by s.startsAt")
    List<ConsultationSlot> findByConsultationForUpdate(@Param("id") UUID consultationId);

    List<ConsultationSlot> findByConsultationIdInAndStatusOrderByStartsAt(Collection<UUID> consultationIds, SlotStatus status);
}
