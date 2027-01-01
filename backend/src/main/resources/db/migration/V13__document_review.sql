-- Every document of a patient is checked by the agency: readable, complete, the right type. This is never a medical opinion.
ALTER TABLE medical_documents
    DROP CONSTRAINT medical_documents_category_check,
    DROP CONSTRAINT medical_documents_document_type_check,
    ADD CONSTRAINT medical_documents_category_check CHECK (category IN ('IDENTITY', 'MEDICAL', 'DISCHARGE', 'TRAVEL', 'FINANCIAL')),
    ADD CONSTRAINT medical_documents_document_type_check CHECK (document_type IN
        ('PASSPORT', 'NATIONAL_ID', 'MEDICAL_HISTORY', 'MEDICAL_REPORT', 'PRESCRIPTION', 'LAB_REPORT', 'IMAGING_REPORT', 'XRAY', 'TREATMENT_RECORD',
         'DISCHARGE_SUMMARY', 'FOLLOW_UP_DOCUMENT', 'VISA_DOCUMENT', 'TRAVEL_DOCUMENT', 'HOSPITAL_QUOTATION', 'PAYMENT_RECEIPT', 'OTHER')),
    ADD COLUMN page_count integer CHECK (page_count > 0),
    ADD COLUMN review_status varchar(20) NOT NULL DEFAULT 'PENDING' CHECK (review_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    ADD COLUMN review_reason varchar(500),
    ADD COLUMN reviewed_by uuid REFERENCES users (id),
    ADD COLUMN reviewed_at timestamptz,
    ADD COLUMN replaces_id uuid REFERENCES medical_documents (id),
    ADD CONSTRAINT medical_documents_reason_check CHECK (review_status <> 'REJECTED' OR review_reason IS NOT NULL);
CREATE UNIQUE INDEX ux_documents_replaces ON medical_documents (replaces_id);
CREATE INDEX ix_documents_review ON medical_documents (patient_id) WHERE review_status = 'PENDING' AND deleted_at IS NULL;

-- What a hospital already works with, what staff added and what belongs to a confirmed identity counts as checked
UPDATE medical_documents d SET review_status = 'APPROVED', reviewed_at = now()
FROM patient_profiles p WHERE p.id = d.patient_id AND (d.uploaded_by <> p.user_id
    OR (d.category = 'IDENTITY' AND p.verification_status = 'VERIFIED')
    OR EXISTS (SELECT 1 FROM inquiry_documents i JOIN inquiry_hospitals h ON h.inquiry_id = i.inquiry_id WHERE i.document_id = d.id AND h.forwarded_at IS NOT NULL));
