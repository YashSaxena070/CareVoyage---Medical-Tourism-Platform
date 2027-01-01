package com.carevoyage.medicaldocument.service;

import com.carevoyage.audit.service.AuditService;
import com.carevoyage.common.crypto.Hashing;
import com.carevoyage.common.error.ApiException;
import com.carevoyage.common.malware.UploadGuard;
import com.carevoyage.common.persistence.Rows;
import com.carevoyage.common.persistence.SqlFilter;
import com.carevoyage.common.security.AccessPolicy;
import com.carevoyage.common.security.AuthUser;
import com.carevoyage.common.settings.SettingsService;
import com.carevoyage.common.storage.FileInspector;
import com.carevoyage.common.storage.ObjectStorage;
import com.carevoyage.common.util.States;
import com.carevoyage.config.CareVoyageProperties;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentReview;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DownloadLink;
import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.entity.DocumentReviewStatus;
import com.carevoyage.medicaldocument.entity.DocumentType;
import com.carevoyage.medicaldocument.entity.MedicalDocument;
import com.carevoyage.medicaldocument.entity.ScanStatus;
import com.carevoyage.medicaldocument.repository.MedicalDocumentRepository;
import com.carevoyage.notification.entity.NotificationType;
import com.carevoyage.notification.service.NotificationService;
import com.carevoyage.patient.entity.PatientProfile;
import com.carevoyage.patient.repository.PatientProfileRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class DocumentServiceImpl implements DocumentService {
    private static final int MAX_DOCUMENTS = 100;
    private static final String SELECT = """
            SELECT d.*, u.full_name AS uploader, (pp.user_id = d.uploaded_by) AS by_patient, EXISTS (SELECT 1 FROM medical_documents r WHERE r.replaces_id = d.id) AS replaced
            FROM medical_documents d JOIN users u ON u.id = d.uploaded_by JOIN patient_profiles pp ON pp.id = d.patient_id\s""";

    private final MedicalDocumentRepository documents;
    private final FileInspector inspector;
    private final UploadGuard uploads;
    private final ObjectStorage storage;
    private final SettingsService settings;
    private final AccessPolicy policy;
    private final AuditService audit;
    private final PatientProfileRepository patients;
    private final NotificationService notifications;
    private final CareVoyageProperties properties;
    private final JdbcClient jdbc;
    private final Clock clock;

    @Override
    @Transactional
    public DocumentView upload(AuthUser actor, UUID patientId, DocumentType type, LocalDate reportDate, String filename, byte[] content) {
        String name = FileInspector.safeName(filename);
        FileInspector.Inspected file = inspector.inspect(name, content);
        String contentType = file.contentType();
        if (type.getCategory() == DocumentCategory.IDENTITY && "application/dicom".equals(contentType)) {
            throw ApiException.badRequest("UNSUPPORTED_FILE", "Upload your identity document as a PDF, JPG or PNG file.");
        }
        if (reportDate != null && reportDate.isAfter(LocalDate.now(clock))) {
            throw ApiException.badRequest("INVALID_DATE", "The report date cannot be in the future.");
        }
        if (documents.countByPatientIdAndDeletedAtIsNull(patientId) >= MAX_DOCUMENTS) {
            throw ApiException.conflict("TOO_MANY_DOCUMENTS", "You reached the limit of " + MAX_DOCUMENTS + " documents. Delete one that is no longer needed.");
        }
        String hash = Hashing.sha256Hex(content);
        if (documents.existsByPatientIdAndSha256AndDeletedAtIsNull(patientId, hash)) {
            throw ApiException.conflict("DUPLICATE_FILE", "This file was already uploaded.");
        }
        uploads.requireClean(content, actor.id());

        boolean shortRetention = type.getCategory() == DocumentCategory.IDENTITY || type.getCategory() == DocumentCategory.TRAVEL;
        int months = settings.number(shortRetention ? "retention.identity_months" : "retention.medical_months").intValue();
        MedicalDocument d = new MedicalDocument();
        d.setPatientId(patientId);
        d.setUploadedBy(actor.id());
        d.setCategory(type.getCategory());
        d.setDocumentType(type);
        d.setOriginalFilename(name);
        d.setContentType(contentType);
        d.setSizeBytes(content.length);
        d.setSha256(hash);
        d.setStorageKey("patients/" + patientId + "/" + UUID.randomUUID());
        d.setScanStatus(ScanStatus.CLEAN);
        d.setReportDate(reportDate);
        d.setPageCount(file.pages());
        // Papers from the hospital or the agency need no check by the agency
        d.setReviewStatus(patientId.equals(actor.patientId()) ? DocumentReviewStatus.PENDING : DocumentReviewStatus.APPROVED);
        d.setRetentionUntil(LocalDate.now(clock).plusMonths(months).atStartOfDay(ZoneOffset.UTC).toInstant());
        documents.saveAndFlush(d);
        storage.put(d.getStorageKey(), content, contentType);
        removeFileOnRollback(d.getStorageKey());
        audit.record(actor, "DOCUMENT_UPLOADED", "medical_document", d.getId(), patientId, States.label(type) + ", " + content.length / 1024 + " KB");
        return view(d.getId());
    }

    private DocumentView view(UUID id) {
        return jdbc.sql(SELECT + "WHERE d.id = :id").param("id", id).query(DocumentServiceImpl::view).single();
    }

    @Override
    @Transactional
    public DocumentView replace(AuthUser me, UUID rejectedId, LocalDate reportDate, String filename, byte[] content) {
        MedicalDocument old = documents.findByIdAndDeletedAtIsNull(rejectedId).filter(x -> x.getPatientId().equals(me.patientId()))
                .orElseThrow(() -> ApiException.notFound("The document"));
        if (old.getReviewStatus() != DocumentReviewStatus.REJECTED || documents.existsByReplacesId(rejectedId)) {
            throw ApiException.conflict("NOT_REPLACEABLE", "Only a document that was not accepted can be sent again, and only once.");
        }
        DocumentView view = upload(me, me.patientId(), old.getDocumentType(), reportDate, filename, content);
        documents.findById(view.id()).orElseThrow().setReplacesId(rejectedId);
        documents.flush();
        // The new file takes the place of the old one wherever the patient had already added it
        jdbc.sql("INSERT INTO inquiry_documents (inquiry_id, document_id) SELECT inquiry_id, :new FROM inquiry_documents WHERE document_id = :old")
                .param("new", view.id()).param("old", rejectedId).update();
        return view(view.id());
    }

    @Override
    @Transactional
    public DocumentView review(AuthUser me, UUID documentId, DocumentReview r) {
        MedicalDocument d = documents.findByIdAndDeletedAtIsNull(documentId).filter(x -> policy.canAccessPatient(me, x.getPatientId()))
                .orElseThrow(() -> ApiException.notFound("The document"));
        PatientProfile patient = patients.findDetailed(d.getPatientId()).orElseThrow();
        if (d.getCategory() == DocumentCategory.IDENTITY) {
            throw ApiException.conflict("IDENTITY_REVIEW", "Identity documents are decided together in the identity check.");
        }
        if (!d.getUploadedBy().equals(patient.getUser().getId())) {
            throw ApiException.conflict("NOT_REVIEWABLE", "Only documents from the patient are checked by the agency.");
        }
        if (r.status() == DocumentReviewStatus.PENDING || (r.status() == DocumentReviewStatus.REJECTED && !StringUtils.hasText(r.reason()))) {
            throw ApiException.badRequest("REASON_REQUIRED", "Accept the document, or tell the patient what has to be better.");
        }
        if (documents.existsByReplacesId(documentId)) {
            throw ApiException.conflict("NOT_REVIEWABLE", "The patient has already sent a new version of this document.");
        }
        d.setReviewStatus(r.status());
        d.setReviewReason(r.status() == DocumentReviewStatus.REJECTED ? r.reason().trim() : null);
        d.setReviewedBy(me.id());
        d.setReviewedAt(clock.instant());
        documents.saveAndFlush(d);
        audit.record(me, "DOCUMENT_" + r.status(), "medical_document", d.getId(), d.getPatientId(), States.label(d.getDocumentType()) + (d.getReviewReason() == null ? "" : ": " + d.getReviewReason()));
        if (r.status() == DocumentReviewStatus.REJECTED) {
            notifications.notify(patient.getUser(), NotificationType.DOCUMENT_REJECTED, "/patient/documents");
        } else if (waiting(d.getPatientId()) == 0) {
            // One message when everything is checked, not one for each file
            notifications.notify(patient.getUser(), NotificationType.DOCUMENT_APPROVED, "/patient/documents");
        }
        return view(documentId);
    }

    private int waiting(UUID patientId) {
        return jdbc.sql("SELECT count(*) FROM medical_documents WHERE patient_id = :patient AND review_status = 'PENDING' AND category <> 'IDENTITY' AND deleted_at IS NULL")
                .param("patient", patientId).query(Integer.class).single();
    }

    @Override
    @Transactional
    public void decideIdentity(AuthUser me, UUID patientId, DocumentReviewStatus status, String reason) {
        jdbc.sql("""
                        UPDATE medical_documents SET review_status = :status, review_reason = :reason, reviewed_by = :by, reviewed_at = now(), updated_at = now()
                        WHERE patient_id = :patient AND category = 'IDENTITY' AND review_status = 'PENDING' AND deleted_at IS NULL""")
                .param("status", status.name()).param("reason", status == DocumentReviewStatus.REJECTED ? reason.substring(0, Math.min(reason.length(), 500)) : null)
                .param("by", me.id()).param("patient", patientId).update();
    }

    private void removeFileOnRollback(String key) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) {
                    storage.delete(key);
                }
            }
        });
    }

    @Override
    @Transactional(readOnly = true)
    public List<DocumentView> ofPatient(UUID patientId, DocumentCategory category) {
        SqlFilter filter = new SqlFilter().and("d.deleted_at IS NULL").and("d.patient_id = :patient", "patient", patientId).and("d.category = :category", "category", category);
        return jdbc.sql(SELECT + filter.where() + " ORDER BY d.created_at DESC").params(filter.params()).query(DocumentServiceImpl::view).list();
    }

    @Override
    @Transactional(readOnly = true)
    public List<DocumentView> ofInquiry(UUID inquiryId, boolean approvedOnly) {
        return jdbc.sql(SELECT + "JOIN inquiry_documents i ON i.document_id = d.id WHERE i.inquiry_id = :inquiry AND d.deleted_at IS NULL AND (NOT :approved OR d.review_status = 'APPROVED') ORDER BY d.created_at DESC")
                .param("inquiry", inquiryId).param("approved", approvedOnly).query(DocumentServiceImpl::view).list();
    }

    @Override
    @Transactional
    public void delete(AuthUser me, UUID documentId) {
        MedicalDocument d = documents.findByIdAndDeletedAtIsNull(documentId).filter(x -> x.getPatientId().equals(me.patientId()))
                .orElseThrow(() -> ApiException.notFound("The document"));
        if (d.getCategory() == DocumentCategory.DISCHARGE) {
            throw ApiException.conflict("DOCUMENT_LOCKED", "Discharge documents come from your hospital and stay in your record.");
        }
        if (d.getCategory() == DocumentCategory.IDENTITY && jdbc.sql("SELECT EXISTS (SELECT 1 FROM identity_verifications WHERE patient_id = :id AND status IN ('PENDING', 'UNDER_REVIEW'))")
                .param("id", me.patientId()).query(Boolean.class).single()) {
            throw ApiException.conflict("DOCUMENT_LOCKED", "Identity documents cannot be deleted while they are being reviewed.");
        }
        d.setDeletedAt(clock.instant());
        d.setDeletedBy(me.id());
        audit.record(me, "DOCUMENT_DELETED", "medical_document", d.getId(), d.getPatientId(), States.label(d.getDocumentType()));
    }

    @Override
    @Transactional
    public DownloadLink download(AuthUser user, UUID documentId) {
        MedicalDocument d = requireReadable(user, documentId);
        Duration ttl = properties.storage().signedUrlTtl();
        audit.record(user, "DOCUMENT_OPENED", "medical_document", d.getId(), d.getPatientId(), States.label(d.getDocumentType()));
        return new DownloadLink(storage.signedUrl(d.getStorageKey(), d.getOriginalFilename(), d.getContentType(), ttl), d.getOriginalFilename(),
                d.getContentType(), clock.instant().plus(ttl));
    }

    @Override
    @Transactional
    public byte[] read(AuthUser user, UUID documentId) {
        return storage.get(requireReadable(user, documentId).getStorageKey());
    }

    private MedicalDocument requireReadable(AuthUser user, UUID documentId) {
        MedicalDocument d = documents.findByIdAndDeletedAtIsNull(documentId).filter(x -> x.getPurgedAt() == null)
                .orElseThrow(() -> ApiException.notFound("The document"));
        boolean allowed = switch (user.role()) {
            case PATIENT -> d.getPatientId().equals(user.patientId());
            case AGENCY_COORDINATOR, SUPER_ADMIN -> policy.canAccessPatient(user, d.getPatientId())
                    || (d.getCategory() == DocumentCategory.IDENTITY && policy.canVerify(user, d.getPatientId()));
            case HOSPITAL_ADMIN, DOCTOR -> policy.canProviderReadDocument(user, documentId);
            case TRAVEL_PARTNER -> false;
        };
        if (!allowed) {
            log.warn("User {} ({}) was refused access to document {}", user.id(), user.role(), documentId);
            throw ApiException.forbidden("You are not allowed to open this document.");
        }
        return d;
    }

    private static DocumentView view(ResultSet rs, int n) throws SQLException {
        boolean byPatient = rs.getBoolean("by_patient");
        return new DocumentView(Rows.uuid(rs, "id"), Rows.enumeration(rs, "category", DocumentCategory.class), Rows.enumeration(rs, "document_type", DocumentType.class),
                rs.getString("original_filename"), rs.getString("content_type"), rs.getLong("size_bytes"), Rows.date(rs, "report_date"),
                Rows.instant(rs, "created_at"), byPatient ? "Patient" : rs.getString("uploader"), byPatient, Rows.instant(rs, "retention_until"),
                Rows.enumeration(rs, "review_status", DocumentReviewStatus.class), rs.getString("review_reason"), Rows.instant(rs, "reviewed_at"), rs.getBoolean("replaced"), Rows.integer(rs, "page_count"));
    }
}
