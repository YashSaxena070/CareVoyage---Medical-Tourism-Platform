package com.carevoyage.ai.service;

import com.carevoyage.ai.client.AiClient;
import com.carevoyage.ai.dto.AiDtos;
import com.carevoyage.ai.dto.AiDtos.AssistantAnswer;
import com.carevoyage.ai.dto.AiDtos.AssistantRequest;
import com.carevoyage.ai.dto.AiDtos.ChecklistItem;
import com.carevoyage.ai.dto.AiDtos.ChecklistState;
import com.carevoyage.ai.dto.AiDtos.CostExplanation;
import com.carevoyage.ai.dto.AiDtos.CostQuestion;
import com.carevoyage.ai.dto.AiDtos.DiscoveryAnswer;
import com.carevoyage.ai.dto.AiDtos.DiscoveryRequest;
import com.carevoyage.ai.dto.AiDtos.DraftPurpose;
import com.carevoyage.ai.dto.AiDtos.DraftRequest;
import com.carevoyage.ai.dto.AiDtos.DraftView;
import com.carevoyage.ai.dto.AiDtos.ExtractionResult;
import com.carevoyage.ai.dto.AiDtos.ExtractionView;
import com.carevoyage.ai.dto.AiDtos.InquiryChecklist;
import com.carevoyage.ai.entity.DocumentExtraction;
import com.carevoyage.ai.entity.ExtractionStatus;
import com.carevoyage.ai.repository.DocumentExtractionRepository;
import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.util.Money;
import com.carevoyage.common.util.States;
import com.carevoyage.common.util.Zones;
import com.carevoyage.consent.entity.ConsentType;
import com.carevoyage.consent.service.ConsentService;
import com.carevoyage.hospital.dto.HospitalDtos.HospitalCard;
import com.carevoyage.hospital.service.HospitalDirectoryService;
import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.entity.DocumentType;
import com.carevoyage.medicaldocument.entity.MedicalDocument;
import com.carevoyage.medicaldocument.repository.MedicalDocumentRepository;
import com.carevoyage.medicaldocument.service.DocumentService;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;
import com.carevoyage.pricing.dto.PricingDtos.Comparison;
import com.carevoyage.pricing.dto.PricingDtos.CostRange;
import com.carevoyage.pricing.service.ComparisonService;
import com.carevoyage.treatment.service.TreatmentService;
import com.carevoyage.user.entity.User;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import tools.jackson.databind.json.JsonMapper;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AiAssistServiceImpl implements AiAssistService {
    private static final String RULES = "rules";

    private final AiClient ai;
    private final DocumentExtractionRepository extractions;
    private final DocumentService documents;
    private final ConsentService consents;
    private final HospitalDirectoryService directory;
    private final TreatmentService treatments;
    private final ComparisonService comparisons;
    private final PatientProfileRepository patients;
    private final MedicalDocumentRepository files;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final JsonMapper json;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    public AssistantAnswer ask(AssistantRequest request) {
        List<AiClient.Knowledge> knowledge = new ArrayList<>(jdbc.sql("SELECT question, answer FROM faqs WHERE published ORDER BY sort_order")
                .query((rs, n) -> new AiClient.Knowledge(rs.getString("question"), rs.getString("answer"), "/faq")).list());
        knowledge.addAll(jdbc.sql("""
                        SELECT t.slug, t.name, t.summary, s.name AS specialty, t.india_stay_min_days, t.india_stay_max_days FROM treatments t JOIN specialties s ON s.id = t.specialty_id
                        WHERE t.published ORDER BY t.name""")
                .query((rs, n) -> new AiClient.Knowledge(rs.getString("name"), rs.getString("summary") + " Specialty: " + rs.getString("specialty") + ". Usual stay in India: "
                        + rs.getInt("india_stay_min_days") + " to " + rs.getInt("india_stay_max_days") + " days.", "/treatments/" + rs.getString("slug"))).list());
        AiClient.AssistantReply reply = ai.assistant(new AiClient.AssistantCall(request.messages(), request.language(), knowledge));
        return new AssistantAnswer(reply.answer(), reply.links() == null ? List.of() : reply.links(), generated(reply.engine()), AiDtos.DISCLAIMER);
    }

    @Override
    public DiscoveryAnswer discover(DiscoveryRequest request) {
        List<AiClient.TreatmentOption> options = treatments.search(null, null, null, false, 0, 100).items().stream().map(t -> new AiClient.TreatmentOption(t.slug(), t.name(), t.specialtyName())).toList();
        List<String> cities = directory.cities();
        AiClient.DiscoveryReply reply = ai.discover(new AiClient.DiscoveryCall(request.query(), request.language(), options, cities));
        // Only values from our own catalogue count, whatever the service answered
        AiClient.TreatmentOption treatment = options.stream().filter(o -> o.slug().equals(reply.treatmentSlug())).findFirst().orElse(null);
        String city = cities.stream().filter(c -> c.equalsIgnoreCase(reply.city())).findFirst().orElse(null);
        List<HospitalCard> hospitals = treatment == null && city == null ? List.of() : directory.search(null, city, null, treatment == null ? null : treatment.slug(), null, 0, 6).items();
        if (hospitals.isEmpty() && treatment != null && city != null) {
            hospitals = directory.search(null, null, null, treatment.slug(), null, 0, 6).items();
            city = null;
        }
        return new DiscoveryAnswer(reply.explanation(), treatment == null ? null : treatment.slug(), treatment == null ? null : treatment.name(), city, hospitals, generated(reply.engine()), AiDtos.DISCLAIMER);
    }

    @Override
    public CostExplanation explain(CostQuestion q) {
        Comparison c = comparisons.compare(q.treatment(), q.country(), q.currency(), q.hospital(), q.companions());
        Locale locale = Locale.forLanguageTag(q.language());
        List<AiClient.Fact> facts = new ArrayList<>();
        facts.add(new AiClient.Fact("home", range(c.home(), c, locale)));
        facts.add(new AiClient.Fact("treatment_in_india", range(c.indiaTreatment(), c, locale)));
        c.extras().forEach(x -> facts.add(new AiClient.Fact(x.label(), range(x.range(), c, locale))));
        // Without figures for the journey the total is not the price of everything, and must not be called that
        facts.add(new AiClient.Fact(c.travelEvidence() == null ? "treatment_and_fee_without_travel" : "total_in_india", range(c.indiaTotal(), c, locale)));
        boolean saves = c.savings() != null && c.savings().likely();
        if (saves) {
            facts.add(new AiClient.Fact("typical_saving", Money.estimate(c.savings().typical(), c.rate().currency(), locale) + " (" + c.savings().typicalPercent() + "%)"));
        }
        facts.add(new AiClient.Fact("travellers", String.valueOf(c.travellers())));
        facts.add(new AiClient.Fact("stay_days", c.stayMinDays() + " to " + c.stayMaxDays()));
        if (c.homeEvidence() != null && c.homeEvidence().sourceName() != null) {
            facts.add(new AiClient.Fact("home_source", c.homeEvidence().sourceName() + (c.homeEvidence().demo() ? " (demo data)" : "")));
        }
        AiClient.TextReply reply = ai.explain(new AiClient.ExplainCall(q.language(), c.treatmentName(), Locale.of("", c.country().code()).getDisplayCountry(locale), saves, facts));
        return new CostExplanation(reply.text(), generated(reply.engine()), AiDtos.DISCLAIMER);
    }

    private static String range(CostRange r, Comparison c, Locale locale) {
        String currency = c.rate().currency();
        return r == null ? "not available" : Money.estimate(r.min(), currency, locale) + " to " + Money.estimate(r.max(), currency, locale);
    }

    @Override
    public ExtractionView extract(AuthUser me, UUID documentId) {
        MedicalDocument document = readable(me, documentId);
        if (document.getCategory() == DocumentCategory.IDENTITY) {
            throw ApiException.conflict("IDENTITY_NOT_PROCESSED", "Identity documents are checked by people only and are never sent to automated tools.");
        }
        if (!consents.isActive(document.getPatientId(), ConsentType.AI_PROCESSING)) {
            throw ApiException.conflict("AI_CONSENT_MISSING", "The patient has not agreed to automated document processing. They can switch it on under Privacy and consents.");
        }
        DocumentExtraction e = new DocumentExtraction();
        e.setDocumentId(documentId);
        e.setRequestedBy(me.id());
        try {
            AiClient.ExtractReply reply = ai.extract(documents.read(me, documentId), document.getContentType());
            e.setStatus(ExtractionStatus.COMPLETED);
            e.setDetectedType(reply.detectedType());
            e.setEngine(reply.engine());
            e.setAiGenerated(generated(reply.engine()));
            e.setResult(json.writeValueAsString(new ExtractionResult(reply.detectedType(), reply.confidence(), reply.fields(), reply.summary(), reply.warnings(), reply.pages())));
        } catch (ApiException problem) {
            if (!"AI_UNAVAILABLE".equals(problem.getCode())) {
                throw problem;
            }
            e.setStatus(ExtractionStatus.FAILED);
            e.setError(problem.getMessage());
        }
        extractions.saveAndFlush(e);
        audit.record(me, "DOCUMENT_EXTRACTED", "medical_document", documentId, document.getPatientId(), "Automated reading " + States.label(e.getStatus()) + (e.getEngine() == null ? "" : ", " + e.getEngine()));
        return view(e);
    }

    @Override
    public ExtractionView latest(AuthUser me, UUID documentId) {
        return extractions.findFirstByDocumentIdOrderByCreatedAtDesc(readable(me, documentId).getId()).map(this::view).orElse(null);
    }

    private MedicalDocument readable(AuthUser me, UUID documentId) {
        return files.findById(documentId).filter(d -> d.getDeletedAt() == null && policy.canAccessPatient(me, d.getPatientId())).orElseThrow(() -> ApiException.notFound("The document"));
    }

    private ExtractionView view(DocumentExtraction e) {
        return new ExtractionView(e.getDocumentId(), e.getStatus(), e.getResult() == null ? null : json.readValue(e.getResult(), ExtractionResult.class), e.getError(), e.isAiGenerated(), e.getEngine(),
                e.getCreatedAt() == null ? clock.instant() : e.getCreatedAt(), AiDtos.DISCLAIMER);
    }

    @Override
    @Transactional(readOnly = true)
    public List<InquiryChecklist> checklist(AuthUser me, UUID patientId) {
        policy.requirePatientAccess(me, patientId);
        return checklist(patientId);
    }

    private record OpenInquiry(UUID id, String reference, String treatment, UUID specialtyId) {
    }

    private List<InquiryChecklist> checklist(UUID patientId) {
        LocalDate today = LocalDate.now(clock);
        List<OpenInquiry> open = jdbc.sql("""
                        SELECT i.id, i.reference, t.name, t.specialty_id FROM treatment_inquiries i JOIN treatments t ON t.id = i.treatment_id
                        WHERE i.patient_id = :patient AND i.status NOT IN ('COMPLETED', 'CLOSED', 'CANCELLED') ORDER BY i.created_at DESC""").param("patient", patientId)
                .query((rs, n) -> new OpenInquiry(Rows.uuid(rs, "id"), rs.getString("reference"), rs.getString("name"), Rows.uuid(rs, "specialty_id"))).list();
        return open.stream().map(i -> {
            List<ChecklistItem> items = jdbc.sql("""
                            SELECT r.label, r.document_type, r.max_age_days, (SELECT max(COALESCE(d.report_date, d.created_at::date)) FROM medical_documents d
                                WHERE d.patient_id = :patient AND d.document_type = r.document_type AND d.deleted_at IS NULL AND d.review_status <> 'REJECTED') AS newest
                            FROM document_requirements r WHERE r.specialty_id IS NULL OR r.specialty_id = :specialty ORDER BY r.sort_order""")
                    .param("patient", patientId).param("specialty", i.specialtyId()).query((rs, n) -> {
                        LocalDate newest = Rows.date(rs, "newest");
                        Integer maxAge = Rows.integer(rs, "max_age_days");
                        ChecklistState state = newest == null ? ChecklistState.MISSING : maxAge != null && newest.isBefore(today.minusDays(maxAge)) ? ChecklistState.OUTDATED : ChecklistState.PRESENT;
                        return new ChecklistItem(rs.getString("label"), Rows.enumeration(rs, "document_type", DocumentType.class), state, newest, maxAge);
                    }).list();
            return new InquiryChecklist(i.id(), i.reference(), i.treatment(), items, (int) items.stream().filter(x -> x.state() != ChecklistState.PRESENT).count());
        }).toList();
    }

    @Override
    public DraftView draft(AuthUser me, DraftRequest request) {
        policy.requirePatientAccess(me, request.patientId());
        PatientProfile patient = patients.findDetailed(request.patientId()).orElseThrow(() -> ApiException.notFound("The patient"));
        User user = patient.getUser();
        String language = StringUtils.hasText(request.language()) ? request.language() : user.getPreferredLanguage();
        // Facts carry no name, number or contact detail. Names are filled in here, after the text came back.
        boolean allowModel = consents.isActive(patient.getId(), ConsentType.AI_PROCESSING);
        AiClient.TextReply reply = ai.draft(new AiClient.DraftCall(request.purpose().name(), language, facts(request.purpose(), patient, language), StringUtils.hasText(request.note()) ? request.note().trim() : null, allowModel));
        String body = reply.text().replace("{{patient}}", user.getFullName().split(" ")[0]).replace("{{coordinator}}", me.fullName());
        audit.record(me, "MESSAGE_DRAFTED", "patient", patient.getId(), patient.getId(), States.label(request.purpose()) + ", " + reply.engine());
        return new DraftView(body, language, generated(reply.engine()), AiDtos.DISCLAIMER);
    }

    private List<AiClient.Fact> facts(DraftPurpose purpose, PatientProfile patient, String language) {
        UUID id = patient.getId();
        User user = patient.getUser();
        Locale locale = language.equals(user.getPreferredLanguage()) ? user.locale() : Locale.forLanguageTag(language);
        DateTimeFormatter day = DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(locale);
        return switch (purpose) {
            case GENERAL -> List.of();
            case DOCUMENTS_MISSING -> checklist(id).stream().flatMap(c -> c.items().stream()).filter(x -> x.state() != ChecklistState.PRESENT).map(ChecklistItem::label).distinct()
                    .map(label -> new AiClient.Fact("document", label)).toList();
            case INQUIRY_UPDATE -> row("SELECT i.reference, i.status, t.name FROM treatment_inquiries i JOIN treatments t ON t.id = i.treatment_id WHERE i.patient_id = :id ORDER BY i.created_at DESC LIMIT 1", id,
                    rs -> facts("reference", rs.getString("reference"), "status", rs.getString("status").toLowerCase(Locale.ROOT).replace('_', ' '), "treatment", rs.getString("name")));
            case CONSULTATION -> row("""
                    SELECT x.scheduled_start, d.full_name, h.name FROM consultations x JOIN doctors d ON d.id = x.doctor_id JOIN hospitals h ON h.id = x.hospital_id
                    WHERE x.patient_id = :id AND x.status IN ('PROPOSED', 'SCHEDULED') ORDER BY x.scheduled_start NULLS LAST LIMIT 1""", id, rs -> {
                Instant start = Rows.instant(rs, "scheduled_start");
                return facts("doctor", rs.getString("full_name"), "hospital", rs.getString("name"), "time", start == null ? null : Zones.format(start, user.zone(), locale));
            });
            case QUOTATION -> row("SELECT q.reference, q.valid_until, h.name FROM quotations q JOIN hospitals h ON h.id = q.hospital_id WHERE q.patient_id = :id AND q.status = 'SENT' ORDER BY q.sent_at DESC LIMIT 1", id,
                    rs -> facts("reference", rs.getString("reference"), "hospital", rs.getString("name"), "valid_until", day.format(Rows.date(rs, "valid_until"))));
            case TRAVEL_PLAN -> row("SELECT arrival_date, departure_date, destination_city FROM travel_itineraries WHERE patient_id = :id", id, rs -> {
                LocalDate arrival = Rows.date(rs, "arrival_date");
                LocalDate departure = Rows.date(rs, "departure_date");
                return facts("city", rs.getString("destination_city"), "arrival", arrival == null ? null : day.format(arrival), "departure", departure == null ? null : day.format(departure));
            });
            case PAYMENT_REMINDER -> row("SELECT invoice_number, total_inr - paid_inr AS open, due_date FROM invoices WHERE patient_id = :id AND status IN ('ISSUED', 'PARTIALLY_PAID') ORDER BY due_date LIMIT 1", id,
                    rs -> facts("invoice", rs.getString("invoice_number"), "amount", Money.inr(rs.getBigDecimal("open")), "due", day.format(Rows.date(rs, "due_date"))));
            case FOLLOW_UP -> row("SELECT title, due_at FROM follow_ups WHERE patient_id = :id AND status = 'SCHEDULED' ORDER BY due_at LIMIT 1", id,
                    rs -> facts("follow_up", rs.getString("title"), "due", Zones.format(Rows.instant(rs, "due_at"), user.zone(), locale)));
        };
    }

    private interface FactReader {
        List<AiClient.Fact> read(ResultSet rs) throws SQLException;
    }

    private List<AiClient.Fact> row(String sql, UUID patientId, FactReader reader) {
        List<List<AiClient.Fact>> rows = jdbc.sql(sql).param("id", patientId).query((rs, n) -> reader.read(rs)).list();
        return rows.isEmpty() ? List.of() : rows.getFirst();
    }

    private static List<AiClient.Fact> facts(String... pairs) {
        List<AiClient.Fact> facts = new ArrayList<>();
        for (int i = 0; i < pairs.length; i += 2) {
            if (StringUtils.hasText(pairs[i + 1])) {
                facts.add(new AiClient.Fact(pairs[i], pairs[i + 1]));
            }
        }
        return facts;
    }

    private static boolean generated(String engine) {
        return engine != null && !engine.equals(RULES);
    }
}
