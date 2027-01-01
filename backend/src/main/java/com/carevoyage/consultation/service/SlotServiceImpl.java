package com.carevoyage.consultation.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotRequest;
import com.carevoyage.consultation.dto.ConsultationDtos.SlotView;
import com.carevoyage.consultation.entity.ConsultationSlot;
import com.carevoyage.consultation.entity.SlotStatus;
import com.carevoyage.consultation.repository.ConsultationSlotRepository;
import com.carevoyage.doctor.entity.Doctor;
import com.carevoyage.doctor.repository.DoctorRepository;
import com.carevoyage.hospital.entity.ProfileStatus;
import com.carevoyage.user.entity.RoleCode;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SlotServiceImpl implements SlotService {
    private static final int MAX_AT_ONCE = 40;

    private final ConsultationSlotRepository slots;
    private final DoctorRepository doctors;
    private final AuditService audit;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public List<SlotView> list(AuthUser me, UUID doctorId, Instant from, Instant to) {
        requireDoctor(me, doctorId);
        Instant start = from == null ? clock.instant() : from;
        return slots.findInRange(doctorId, start, to == null ? start.plus(Duration.ofDays(60)) : to).stream().map(SlotView::of).toList();
    }

    @Override
    @Transactional
    public List<SlotView> add(AuthUser me, UUID doctorId, SlotRequest r) {
        Doctor doctor = requireDoctor(me, doctorId);
        if (doctor.getStatus() != ProfileStatus.VERIFIED) {
            throw ApiException.conflict("DOCTOR_NOT_VERIFIED", "Availability can be published after the doctor profile was approved.");
        }
        if (r.from().isBefore(clock.instant()) || !r.until().isAfter(r.from()) || r.until().isAfter(clock.instant().plus(Duration.ofDays(120)))) {
            throw ApiException.badRequest("INVALID_TIME", "Choose a period in the next 120 days.");
        }
        Duration length = Duration.ofMinutes(doctor.getConsultationMinutes());
        List<ConsultationSlot> created = new ArrayList<>();
        for (Instant start = r.from(); !start.plus(length).isAfter(r.until()); start = start.plus(length)) {
            ConsultationSlot slot = new ConsultationSlot();
            slot.setDoctorId(doctorId);
            slot.setStartsAt(start);
            slot.setEndsAt(start.plus(length));
            slot.setCreatedBy(me.id());
            created.add(slot);
        }
        if (created.isEmpty() || created.size() > MAX_AT_ONCE) {
            throw ApiException.badRequest("INVALID_TIME", "A period must fit at least one and at most " + MAX_AT_ONCE + " consultations of " + length.toMinutes() + " minutes.");
        }
        try {
            slots.saveAllAndFlush(created);
        } catch (DataIntegrityViolationException e) {
            throw ApiException.conflict("SLOT_OVERLAP", "One of these times overlaps with an existing slot.");
        }
        audit.record(me, "SLOTS_ADDED", "doctor", doctorId, null, created.size() + " consultation slots for " + doctor.getFullName());
        return created.stream().map(SlotView::of).toList();
    }

    @Override
    @Transactional
    public void remove(AuthUser me, UUID doctorId, UUID slotId) {
        requireDoctor(me, doctorId);
        ConsultationSlot slot = slots.findForUpdate(List.of(slotId)).stream().filter(s -> s.getDoctorId().equals(doctorId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("The slot"));
        if (slot.getStatus() != SlotStatus.AVAILABLE) {
            throw ApiException.conflict("SLOT_IN_USE", "This time was offered to a patient or is booked. Cancel the consultation instead.");
        }
        slot.setStatus(SlotStatus.CANCELLED);
    }

    private Doctor requireDoctor(AuthUser me, UUID doctorId) {
        return doctors.findById(doctorId).filter(d -> me.is(RoleCode.DOCTOR) ? d.getId().equals(me.doctorId()) : d.getHospitalId().equals(me.hospitalId()))
                .orElseThrow(() -> ApiException.notFound("The doctor"));
    }
}
