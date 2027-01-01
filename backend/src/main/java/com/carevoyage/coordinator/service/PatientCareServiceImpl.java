package com.carevoyage.coordinator.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.crypto.CryptoService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.PagedQuery;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.States;
import com.carevoyage.common.web.PageResponse;
import com.carevoyage.consent.entity.ConsentType;
import com.carevoyage.consent.service.ConsentService;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AgencyPatientDetail;
import com.carevoyage.coordinator.dto.CoordinatorDtos.AgencyPatientRow;
import com.carevoyage.coordinator.dto.CoordinatorDtos.CommunicationEntry;
import com.carevoyage.coordinator.dto.CoordinatorDtos.ContactRequest;
import com.carevoyage.coordinator.dto.CoordinatorDtos.NoteView;
import com.carevoyage.coordinator.entity.InternalNote;
import com.carevoyage.coordinator.entity.PatientContact;
import com.carevoyage.coordinator.repository.InternalNoteRepository;
import com.carevoyage.coordinator.repository.PatientContactRepository;
import com.carevoyage.patient.dto.PatientDtos.PatientProfileView;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.JourneyStatus;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.patient.service.JourneyService;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.entity.UserStatus;
import com.carevoyage.user.repository.UserRepository;
import com.carevoyage.verification.entity.VerificationStatus;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PatientCareServiceImpl implements PatientCareService {
    private static final String SELECT = """
            SELECT pp.id, u.full_name, pp.patient_number, c.name AS country_name, u.preferred_language, pp.verification_status, pp.created_at, j.case_id, j.current_stage, j.journey_status, j.stage_since, """ + JourneyService.LATE + """
                    AS stage_late,
                   (SELECT cu.full_name FROM patient_assignments a JOIN coordinators co ON co.id = a.coordinator_id JOIN users cu ON cu.id = co.user_id
                    WHERE a.patient_id = pp.id AND a.ended_at IS NULL) AS coordinator_name,
                   (SELECT count(*) FROM treatment_inquiries i WHERE i.patient_id = pp.id AND i.status NOT IN ('COMPLETED', 'CLOSED', 'CANCELLED')) AS open_inquiries,
                   (SELECT count(*) FROM tasks t WHERE t.patient_id = pp.id AND t.status IN ('OPEN', 'IN_PROGRESS')) AS open_tasks,
                   (SELECT count(*) FROM messages m JOIN conversations cv ON cv.id = m.conversation_id WHERE cv.patient_id = pp.id AND m.from_patient AND m.read_at IS NULL) AS unread,
                   (SELECT count(*) FROM medical_documents d WHERE d.patient_id = pp.id AND d.review_status = 'PENDING' AND d.category <> 'IDENTITY' AND d.deleted_at IS NULL) AS to_review""";
    private static final String FROM = " FROM patient_profiles pp JOIN users u ON u.id = pp.user_id JOIN countries c ON c.id = pp.country_id JOIN patient_journeys j ON j.patient_id = pp.id";

    private final PatientProfileRepository patients;
    private final InternalNoteRepository notes;
    private final PatientContactRepository contacts;
    private final UserRepository users;
    private final AssignmentService assignments;
    private final JourneyService journey;
    private final ConsentService consents;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final PagedQuery paged;
    private final CryptoService crypto;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AgencyPatientRow> search(AuthUser me, String q, VerificationStatus verification, JourneyStage stage, JourneyStatus status, String country, boolean unassigned, int page, int size) {
        SqlFilter filter = new SqlFilter().and("(u.full_name ILIKE '%' || :q || '%' OR pp.patient_number ILIKE '%' || :q || '%' OR j.case_id ILIKE '%' || :q || '%' OR u.email ILIKE '%' || :q || '%')", "q", q)
                .and("pp.verification_status = :verification", "verification", verification).and("j.current_stage = :stage", "stage", stage).and("j.journey_status = :status", "status", status).and("c.iso_code = :country", "country", country);
        if (!me.isAdmin()) {
            filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = pp.id AND a.ended_at IS NULL AND a.coordinator_id = :me)").param("me", me.coordinatorId());
        } else if (unassigned) {
            filter.and("NOT EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = pp.id AND a.ended_at IS NULL)");
        }
        return paged.run(SELECT, FROM, filter, "pp.created_at DESC", page, size, PatientCareServiceImpl::row);
    }

    @Override
    @Transactional
    public AgencyPatientDetail detail(AuthUser me, UUID patientId) {
        policy.requirePatientAccess(me, patientId);
        PatientProfile patient = patients.findDetailed(patientId).orElseThrow(() -> ApiException.notFound("The patient"));
        AgencyPatientRow summary = jdbc.sql(SELECT + FROM + " WHERE pp.id = :id").param("id", patientId).query(PatientCareServiceImpl::row).single();
        audit.record(me, "PATIENT_OPENED", "patient", patientId, patientId, patient.getPatientNumber());
        return new AgencyPatientDetail(PatientProfileView.of(patient), summary, journey.detail(me, patientId), assignments.history(patientId),
                consents.isActive(patientId, ConsentType.AI_PROCESSING), patient.getUser().getStatus() == UserStatus.ACTIVE);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CommunicationEntry> communications(AuthUser me, UUID patientId) {
        policy.requirePatientAccess(me, patientId);
        return jdbc.sql("""
                        SELECT * FROM (
                            SELECT n.channel AS kind, n.title, COALESCE(n.error, '') AS detail, n.status, COALESCE(n.sent_at, n.created_at) AS at, false AS secret
                            FROM notifications n JOIN patient_profiles pp ON pp.user_id = n.user_id WHERE pp.id = :id AND n.channel IN ('EMAIL', 'WHATSAPP') AND NOT n.sensitive
                            UNION ALL
                            SELECT 'MESSAGE', CASE WHEN m.from_patient THEN 'Message from the patient' ELSE 'Message from ' || u.full_name END, '',
                                   CASE WHEN m.read_at IS NULL THEN 'UNREAD' ELSE 'READ' END, m.created_at, false
                            FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN users u ON u.id = m.sender_id WHERE c.patient_id = :id
                            UNION ALL
                            SELECT 'CALL', t.title, COALESCE(t.detail, ''), t.status, COALESCE(t.completed_at, t.due_at, t.created_at), false FROM tasks t WHERE t.patient_id = :id AND t.task_type = 'CALL'
                            UNION ALL
                            SELECT c.channel, 'Noted by ' || u.full_name, c.summary, CASE WHEN c.from_patient THEN 'FROM_PATIENT' ELSE 'TO_PATIENT' END, c.contacted_at, true
                            FROM patient_contacts c JOIN users u ON u.id = c.author_id WHERE c.patient_id = :id
                        ) x ORDER BY at DESC LIMIT 100""").param("id", patientId)
                .query((rs, n) -> new CommunicationEntry(rs.getString("kind"), rs.getString("title"), rs.getBoolean("secret") ? crypto.decryptText(rs.getString("detail")) : rs.getString("detail"),
                        rs.getString("status"), Rows.instant(rs, "at"))).list();
    }

    @Override
    @Transactional
    public List<CommunicationEntry> logContact(AuthUser me, UUID patientId, ContactRequest r) {
        policy.requirePatientAccess(me, patientId);
        PatientContact contact = new PatientContact();
        contact.setPatientId(patientId);
        contact.setAuthorId(me.id());
        contact.setChannel(r.channel());
        contact.setFromPatient(r.fromPatient());
        contact.setSummary(r.summary().trim());
        contact.setContactedAt(r.contactedAt() == null ? clock.instant() : r.contactedAt());
        contacts.saveAndFlush(contact);
        audit.record(me, "CONTACT_NOTED", "patient_contact", contact.getId(), patientId, States.label(r.channel()));
        return communications(me, patientId);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AuditService.AuditEntry> activity(AuthUser me, UUID patientId, int page, int size) {
        policy.requirePatientAccess(me, patientId);
        return audit.search(AuditService.AuditFilter.ofPatient(patientId), page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public List<NoteView> notes(AuthUser me, UUID patientId) {
        policy.requirePatientAccess(me, patientId);
        return notes.findByPatientIdOrderByCreatedAtDesc(patientId, PageRequest.of(0, 100)).stream().map(this::noteView).toList();
    }

    @Override
    @Transactional
    public NoteView addNote(AuthUser me, UUID patientId, String body) {
        policy.requirePatientAccess(me, patientId);
        InternalNote note = new InternalNote();
        note.setPatientId(patientId);
        note.setAuthorId(me.id());
        note.setBody(body.trim());
        notes.saveAndFlush(note);
        audit.record(me, "NOTE_ADDED", "internal_note", note.getId(), patientId, "Internal note added");
        return noteView(note);
    }

    private NoteView noteView(InternalNote n) {
        return new NoteView(n.getId(), users.findById(n.getAuthorId()).map(User::getFullName).orElse("Former employee"), n.getBody(), n.getCreatedAt());
    }

    private static AgencyPatientRow row(ResultSet rs, int n) throws SQLException {
        return new AgencyPatientRow(Rows.uuid(rs, "id"), rs.getString("full_name"), rs.getString("patient_number"), rs.getString("country_name"), rs.getString("preferred_language"),
                Rows.enumeration(rs, "verification_status", VerificationStatus.class), rs.getString("case_id"), Rows.enumeration(rs, "current_stage", JourneyStage.class),
                Rows.enumeration(rs, "journey_status", JourneyStatus.class), Rows.instant(rs, "stage_since"), rs.getBoolean("stage_late"), rs.getString("coordinator_name"),
                rs.getInt("open_inquiries"), rs.getInt("open_tasks"), rs.getInt("unread"), rs.getInt("to_review"), Rows.instant(rs, "created_at"));
    }
}
