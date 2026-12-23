package com.carevoyage.medicaldocument.service;

import com.carevoyage.common.security.AuthUser;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DocumentView;
import com.carevoyage.medicaldocument.dto.DocumentDtos.DownloadLink;
import com.carevoyage.medicaldocument.entity.DocumentCategory;
import com.carevoyage.medicaldocument.entity.DocumentType;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface DocumentService {
    /** The caller must have checked that the actor may add files to this patient. */
    DocumentView upload(AuthUser actor, UUID patientId, DocumentType type, LocalDate reportDate, String filename, byte[] content);

    /** category may be null. */
    List<DocumentView> ofPatient(UUID patientId, DocumentCategory category);

    List<DocumentView> ofInquiry(UUID inquiryId);

    void delete(AuthUser me, UUID documentId);

    DownloadLink download(AuthUser user, UUID documentId);

    /** Reads the file for processing inside the platform, with the same rules as a download. */
    byte[] read(AuthUser user, UUID documentId);
}
