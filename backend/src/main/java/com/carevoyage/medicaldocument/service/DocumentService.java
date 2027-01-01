package com.carevoyage.medicaldocument.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentReview;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DownloadLink;
import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.entity.DocumentReviewStatus;
import com.carevoyage.medicaldocument.entity.DocumentType;

import org.jspecify.annotations.Nullable;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface DocumentService {
    /** The caller must have checked that the actor may add files to this patient. */
    DocumentView upload(AuthUser actor, UUID patientId, DocumentType type, LocalDate reportDate, String filename, byte[] content);

    /** category may be null. */
    List<DocumentView> ofPatient(UUID patientId, DocumentCategory category);

    /** Hospitals see approved documents only. */
    List<DocumentView> ofInquiry(UUID inquiryId, boolean approvedOnly);

    /** The patient sends a better version of a document that was not accepted. */
    DocumentView replace(AuthUser me, UUID rejectedId, @Nullable LocalDate reportDate, String filename, byte[] content);

    /** The agency accepts a document or asks for a better one. */
    DocumentView review(AuthUser me, UUID documentId, DocumentReview review);

    /** The identity check decides about all waiting identity documents at once. */
    void decideIdentity(AuthUser me, UUID patientId, DocumentReviewStatus status, @Nullable String reason);

    void delete(AuthUser me, UUID documentId);

    DownloadLink download(AuthUser user, UUID documentId);

    /** Reads the file for processing inside the platform, with the same rules as a download. */
    byte[] read(AuthUser user, UUID documentId);
}
