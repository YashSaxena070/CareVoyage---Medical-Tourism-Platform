package com.carevoyage.coordinator.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Ids;
import com.carevoyage.coordinator.dto.CoordinatorDtos.ConversationView;
import com.carevoyage.coordinator.dto.CoordinatorDtos.MessageView;
import com.carevoyage.coordinator.entity.ChatMessage;
import com.carevoyage.coordinator.entity.Conversation;
import com.carevoyage.coordinator.repository.ChatMessageRepository;
import com.carevoyage.coordinator.repository.ConversationRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.user.entity.User;
import com.carevoyage.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MessageServiceImpl implements MessageService {
    private static final int HISTORY = 200;

    private final ConversationRepository conversations;
    private final ChatMessageRepository messages;
    private final PatientProfileRepository patients;
    private final UserRepository users;
    private final CareTeam careTeam;
    private final AccessPolicy policy;
    private final NotificationService notifications;
    private final AuditService audit;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional
    public List<MessageView> read(AuthUser me, UUID patientId) {
        policy.requirePatientAccess(me, patientId);
        Conversation conversation = conversations.findByPatientId(patientId).orElse(null);
        if (conversation == null) {
            return List.of();
        }
        boolean patient = me.is(RoleCode.PATIENT);
        List<MessageView> result = messages.findByConversationIdOrderByCreatedAtDesc(conversation.getId(), PageRequest.of(0, HISTORY)).reversed().stream().map(this::view).toList();
        messages.markRead(conversation.getId(), !patient, clock.instant());
        return result;
    }

    @Override
    @Transactional
    public MessageView send(AuthUser me, UUID patientId, String body) {
        policy.requirePatientAccess(me, patientId);
        jdbc.sql("INSERT INTO conversations (id, patient_id) VALUES (:id, :patient) ON CONFLICT (patient_id) DO NOTHING").param("id", Ids.next()).param("patient", patientId).update();
        Conversation conversation = conversations.findByPatientId(patientId).orElseThrow();
        boolean fromPatient = me.is(RoleCode.PATIENT);
        // One notification is enough until the other side has read the conversation
        boolean alreadyNotified = messages.countByConversationIdAndFromPatientAndReadAtIsNull(conversation.getId(), fromPatient) > 0;
        ChatMessage m = new ChatMessage();
        m.setConversationId(conversation.getId());
        m.setSenderId(me.id());
        m.setFromPatient(fromPatient);
        m.setBody(body.trim());
        messages.saveAndFlush(m);
        conversation.setLastMessageAt(clock.instant());
        PatientProfile patient = patients.findDetailed(patientId).orElseThrow(() -> ApiException.notFound("The patient"));
        if (!alreadyNotified) {
            if (fromPatient) {
                notifications.notifyAll(careTeam.responsibleFor(patientId), NotificationType.STAFF_PATIENT_MESSAGE, "/coordinator/messages?patient=" + patientId, patient.getUser().getFullName());
            } else {
                notifications.notify(patient.getUser(), NotificationType.NEW_MESSAGE, "/patient/messages");
            }
        }
        audit.record(me, "MESSAGE_SENT", "message", m.getId(), patientId, fromPatient ? "Patient wrote to the agency" : "Agency wrote to the patient");
        return view(m);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ConversationView> conversations(AuthUser me) {
        SqlFilter filter = new SqlFilter();
        if (!me.isAdmin()) {
            filter.and("EXISTS (SELECT 1 FROM patient_assignments a WHERE a.patient_id = c.patient_id AND a.ended_at IS NULL AND a.coordinator_id = :me)").param("me", me.coordinatorId());
        }
        return jdbc.sql("""
                        SELECT c.id, c.patient_id, u.full_name, pp.patient_number, c.last_message_at,
                               (SELECT count(*) FROM messages m WHERE m.conversation_id = c.id AND m.from_patient AND m.read_at IS NULL) AS unread
                        FROM conversations c JOIN patient_profiles pp ON pp.id = c.patient_id JOIN users u ON u.id = pp.user_id
                        """ + filter.where() + " ORDER BY c.last_message_at DESC NULLS LAST LIMIT 100").params(filter.params())
                .query((rs, n) -> {
                    List<ChatMessage> last = messages.findByConversationIdOrderByCreatedAtDesc(Rows.uuid(rs, "id"), PageRequest.of(0, 1));
                    String text = last.isEmpty() ? "" : last.getFirst().getBody();
                    return new ConversationView(Rows.uuid(rs, "patient_id"), rs.getString("full_name"), rs.getString("patient_number"), text.length() > 120 ? text.substring(0, 117) + "..." : text,
                            !last.isEmpty() && last.getFirst().isFromPatient(), Rows.instant(rs, "last_message_at"), rs.getLong("unread"));
                }).list();
    }

    private MessageView view(ChatMessage m) {
        return new MessageView(m.getId(), m.isFromPatient(), users.findById(m.getSenderId()).map(User::getFullName).orElse("CareVoyage"), m.getBody(), m.getCreatedAt(), m.getReadAt());
    }
}
