package com.carevoyage.patient.service;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.patient.entity.JourneyEvent;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.JourneyEventRepository;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService.StageView;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class JourneyServiceImpl implements JourneyService {
    private final JourneyEventRepository events;
    private final PatientProfileRepository patients;
    private final Clock clock;

    @Override
    @Transactional
    public void advance(PatientProfile patient, JourneyStage stage, String detail) {
        boolean first = stage == JourneyStage.REGISTRATION && !events.existsByPatientIdAndStage(patient.getId(), stage);
        if (!first && stage.ordinal() <= patient.getJourneyStage().ordinal()) {
            return;
        }
        patient.setJourneyStage(stage);
        JourneyEvent event = new JourneyEvent();
        event.setPatientId(patient.getId());
        event.setStage(stage);
        event.setDetail(detail);
        event.setReachedAt(clock.instant());
        events.save(event);
    }

    @Override
    @Transactional(readOnly = true)
    public List<StageView> timeline(UUID patientId) {
        JourneyStage current = patients.findById(patientId).orElseThrow(() -> ApiException.notFound("The patient")).getJourneyStage();
        Map<JourneyStage, JourneyEvent> reached = new EnumMap<>(JourneyStage.class);
        events.findByPatientIdOrderByReachedAt(patientId).forEach(e -> reached.put(e.getStage(), e));
        return Arrays.stream(JourneyStage.values()).map(stage -> {
            JourneyEvent event = reached.get(stage);
            String state = stage.ordinal() < current.ordinal() ? "DONE" : stage == current ? "CURRENT" : "UPCOMING";
            return new StageView(stage, state, event == null ? null : event.getReachedAt(), event == null ? null : event.getDetail());
        }).toList();
    }
}
