package com.carevoyage.common.security;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.user.entity.RoleCode;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

/**
 * Resource-level rules: is this account allowed this record? Permission checks on controllers say what kind of
 * action a role may take. These checks decide which rows.
 */
@Component
@RequiredArgsConstructor
public class AccessPolicy {
    private final JdbcClient jdbc;

    /** Patient themselves, assigned coordinator, or super admin. */
    public void requirePatientAccess(AuthUser user, UUID patientId) {
        if (!canAccessPatient(user, patientId)) {
            throw ApiException.forbidden("This patient is not assigned to you.");
        }
    }

    public boolean canAccessPatient(AuthUser user, UUID patientId) {
        return switch (user.role()) {
            case SUPER_ADMIN -> true;
            case PATIENT -> patientId.equals(user.patientId());
            case AGENCY_COORDINATOR -> isAssigned(user, patientId);
            default -> false;
        };
    }

    public boolean isAssigned(AuthUser user, UUID patientId) {
        return user.coordinatorId() != null && exists("""
                SELECT EXISTS (SELECT 1 FROM patient_assignments
                WHERE patient_id = :patient AND coordinator_id = :coordinator AND ended_at IS NULL)""",
                Map.of("patient", patientId, "coordinator", user.coordinatorId()));
    }

    /** Any verifier may open a case that waits in the verification queue. */
    public boolean canVerify(AuthUser user, UUID patientId) {
        return user.can("verification.review") && (user.isAdmin() || isAssigned(user, patientId) || exists("""
                SELECT EXISTS (SELECT 1 FROM identity_verifications
                WHERE patient_id = :patient AND status IN ('PENDING', 'UNDER_REVIEW', 'RESUBMISSION_REQUIRED'))""",
                Map.of("patient", patientId)));
    }

    /** Medical data reaches a hospital only while the patient's consent for that hospital and inquiry is active. */
    public boolean hasSharingConsent(UUID inquiryId, UUID hospitalId) {
        return exists("""
                SELECT EXISTS (SELECT 1 FROM patient_consents WHERE consent_type = 'MEDICAL_DATA_SHARING'
                AND inquiry_id = :inquiry AND hospital_id = :hospital AND revoked_at IS NULL)""",
                Map.of("inquiry", inquiryId, "hospital", hospitalId));
    }

    /** Hospital staff and doctors: the document must belong to a forwarded inquiry with active consent. */
    public boolean canProviderReadDocument(AuthUser user, UUID documentId) {
        if (user.hospitalId() == null) {
            return false;
        }
        boolean doctor = user.is(RoleCode.DOCTOR);
        return jdbc.sql("""
                        SELECT EXISTS (
                            SELECT 1 FROM inquiry_documents idoc
                            JOIN medical_documents doc ON doc.id = idoc.document_id AND doc.category <> 'IDENTITY' AND doc.review_status = 'APPROVED'
                            JOIN inquiry_hospitals ih ON ih.inquiry_id = idoc.inquiry_id
                            JOIN patient_consents pc ON pc.inquiry_id = ih.inquiry_id AND pc.hospital_id = ih.hospital_id
                                 AND pc.consent_type = 'MEDICAL_DATA_SHARING' AND pc.revoked_at IS NULL
                            WHERE idoc.document_id = :documentId AND ih.hospital_id = :hospitalId AND ih.forwarded_at IS NOT NULL
                              AND ih.status NOT IN ('DECLINED', 'WITHDRAWN', 'NOT_SELECTED')
                              AND (:doctorId::uuid IS NULL OR ih.doctor_id = :doctorId::uuid))""")
                .param("documentId", documentId).param("hospitalId", user.hospitalId())
                .param("doctorId", doctor ? user.doctorId() : null)
                .query(Boolean.class).single();
    }

    private boolean exists(String sql, Map<String, ?> params) {
        return jdbc.sql(sql).params(params).query(Boolean.class).single();
    }
}
