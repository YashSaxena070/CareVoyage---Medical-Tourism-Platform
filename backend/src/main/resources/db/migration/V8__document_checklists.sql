-- Administrative checklist per specialty. It helps to spot missing papers early. Partner hospitals decide what they need.
CREATE TABLE document_requirements (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    specialty_id  uuid REFERENCES specialties (id) ON DELETE CASCADE,
    document_type varchar(40)  NOT NULL CHECK (document_type IN
        ('MEDICAL_REPORT', 'PRESCRIPTION', 'LAB_REPORT', 'IMAGING_REPORT', 'TREATMENT_RECORD', 'DISCHARGE_SUMMARY', 'OTHER')),
    label         varchar(200) NOT NULL,
    max_age_days  integer CHECK (max_age_days > 0),
    sort_order    integer      NOT NULL DEFAULT 0,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_document_requirements ON document_requirements (specialty_id, sort_order);

INSERT INTO document_requirements (specialty_id, document_type, label, max_age_days, sort_order) VALUES
    (NULL, 'MEDICAL_REPORT', 'Latest report from your treating doctor', 365, 1),
    (NULL, 'LAB_REPORT', 'Blood test results', 90, 2);

INSERT INTO document_requirements (specialty_id, document_type, label, max_age_days, sort_order)
SELECT s.id, r.document_type, r.label, r.max_age_days, r.sort_order
FROM (VALUES
    ('cardiology', 'IMAGING_REPORT', 'ECG and echocardiogram or angiogram report', 180, 3),
    ('cardiology', 'PRESCRIPTION', 'List of your current heart medication', 180, 4),
    ('orthopedics', 'IMAGING_REPORT', 'X-ray or MRI report of the joint', 180, 3),
    ('oncology', 'IMAGING_REPORT', 'CT, MRI or PET scan report', 90, 3),
    ('oncology', 'TREATMENT_RECORD', 'Biopsy or pathology report', NULL, 4),
    ('neurology', 'IMAGING_REPORT', 'MRI or CT report of the brain', 90, 3),
    ('dental', 'IMAGING_REPORT', 'Panoramic dental X-ray', 365, 3),
    ('cosmetic-plastic-surgery', 'TREATMENT_RECORD', 'Record of earlier operations, if any', NULL, 3),
    ('fertility', 'TREATMENT_RECORD', 'Record of earlier fertility treatment', NULL, 3),
    ('ophthalmology', 'IMAGING_REPORT', 'Eye scan or biometry report', 180, 3),
    ('gastroenterology', 'IMAGING_REPORT', 'Ultrasound, CT or endoscopy report', 180, 3),
    ('organ-transplantation', 'IMAGING_REPORT', 'Recent scan of the organ', 90, 3),
    ('organ-transplantation', 'TREATMENT_RECORD', 'Donor evaluation and proof of relationship', NULL, 4),
    ('spine-surgery', 'IMAGING_REPORT', 'MRI report of the spine', 180, 3),
    ('bariatric-surgery', 'TREATMENT_RECORD', 'Weight history and earlier diet programmes', NULL, 3)
) AS r (slug, document_type, label, max_age_days, sort_order)
JOIN specialties s ON s.slug = r.slug;

UPDATE system_settings SET description = 'Assign a coordinator automatically with the first inquiry or after the identity check'
WHERE setting_key = 'coordinator.auto_assign';
