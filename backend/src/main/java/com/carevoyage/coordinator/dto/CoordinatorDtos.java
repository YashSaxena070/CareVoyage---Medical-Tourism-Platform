package com.carevoyage.coordinator.dto;

import com.carevoyage.coordinator.entity.AssignmentMethod;
import com.carevoyage.coordinator.entity.ContactChannel;
import com.carevoyage.coordinator.entity.TaskPriority;
import com.carevoyage.coordinator.entity.TaskStatus;
import com.carevoyage.coordinator.entity.TaskType;
import com.carevoyage.patient.dto.JourneyDtos.JourneyDetail;
import com.carevoyage.patient.dto.PatientDtos.PatientProfileView;
import com.carevoyage.patient.entity.JourneyStage;
import com.carevoyage.patient.entity.JourneyStatus;
import com.carevoyage.user.entity.RoleCode;
import com.carevoyage.verification.entity.VerificationStatus;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class CoordinatorDtos {
    private CoordinatorDtos() {
    }

    /** joined is false until the person accepted the invitation. Patients are assigned automatically only after that. */
    public record CoordinatorView(UUID id, UUID userId, String fullName, String email, List<String> languages, int maxActivePatients, boolean available,
                                  boolean active, boolean joined, int activePatients, int openTasks, int overdueTasks, int loadPercent) {
    }

    public record CoordinatorUpdate(@NotEmpty @Size(max = 10) List<@NotBlank @jakarta.validation.constraints.Pattern(regexp = "[a-z]{2}") String> languages,
                                    @Min(1) @Max(500) int maxActivePatients, boolean available) {
    }

    public record AvailabilityRequest(boolean available) {
    }

    public record AvailabilityView(boolean available) {
    }

    public record AssignRequest(@NotNull UUID coordinatorId, @NotBlank @Size(max = 400) String reason) {
    }

    public record AssignmentView(String coordinatorName, AssignmentMethod method, Instant assignedAt, @Nullable Instant endedAt, @Nullable String reason) {
    }

    /** What the patient sees about their coordinator. Without a name, nobody is assigned yet and the agency itself answers. */
    public record CoordinatorCard(@Nullable String fullName, List<String> languages, boolean available, @Nullable Instant since, String supportEmail, String supportPhone) {
    }

    public record AgencyPatientRow(UUID id, String fullName, String patientNumber, String countryName, String preferredLanguage, VerificationStatus verificationStatus,
                                   String caseId, JourneyStage journeyStage, JourneyStatus journeyStatus, Instant stageSince, boolean stageLate, @Nullable String coordinatorName, int openInquiries,
                                   int openTasks, int unreadMessages, int documentsToReview, Instant registeredAt) {
    }

    public record AgencyPatientDetail(PatientProfileView profile, AgencyPatientRow summary, JourneyDetail journey, List<AssignmentView> assignments,
                                      boolean aiConsent, boolean accountActive) {
    }

    public record CommunicationEntry(String kind, String title, @Nullable String detail, @Nullable String status, Instant at) {
    }

    public record TaskView(UUID id, @Nullable UUID patientId, @Nullable String patientName, @Nullable String patientPhone, @Nullable String patientTimeZone, @Nullable UUID assigneeId, @Nullable String assigneeName,
                           @Nullable String createdByName, TaskType type, String title, @Nullable String detail, TaskPriority priority, TaskStatus status, @Nullable Instant dueAt,
                           boolean overdue, @Nullable Instant completedAt, Instant createdAt, @Nullable Instant escalatedAt, @Nullable String escalationReason) {
    }

    public record TaskRequest(UUID patientId, UUID assigneeId, @NotNull TaskType type, @NotBlank @Size(max = 200) String title, @Size(max = 1000) String detail,
                              @NotNull TaskPriority priority, Instant dueAt) {
    }

    public record TaskStatusRequest(@NotNull TaskStatus status) {
    }

    public record EscalationRequest(@NotBlank @Size(max = 500) String reason) {
    }

    /** A call, a visit or a message outside the platform. Without a time it happened now. */
    public record ContactRequest(@NotNull ContactChannel channel, boolean fromPatient, @NotBlank @Size(max = 2000) String summary, @PastOrPresent Instant contactedAt) {
    }

    public record TeamMember(UUID userId, String fullName, RoleCode role) {
    }

    public record NoteView(UUID id, String authorName, String body, Instant createdAt) {
    }

    public record NoteRequest(@NotBlank @Size(max = 4000) String body) {
    }

    public record MessageView(UUID id, boolean fromPatient, String senderName, String body, Instant sentAt, @Nullable Instant readAt) {
    }

    public record MessageRequest(@NotBlank @Size(max = 4000) String body) {
    }

    public record ConversationView(UUID patientId, String patientName, String patientNumber, @Nullable String lastMessage, boolean lastFromPatient, @Nullable Instant lastMessageAt, long unread) {
    }
}
