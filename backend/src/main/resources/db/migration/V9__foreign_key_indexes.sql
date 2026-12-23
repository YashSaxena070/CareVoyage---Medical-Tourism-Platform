-- Every link between records can be followed from both sides without reading a whole table.
-- Columns that only say who did something (…_by) point at users, are never searched and stay without an index.
CREATE INDEX idx_role_permissions_permission ON role_permissions (permission_id);
CREATE INDEX idx_data_requests_patient ON data_requests (patient_id);
CREATE INDEX idx_inquiries_preferred_hospital ON treatment_inquiries (preferred_hospital_id) WHERE preferred_hospital_id IS NOT NULL;
CREATE INDEX idx_consents_hospital ON patient_consents (hospital_id) WHERE hospital_id IS NOT NULL;
CREATE INDEX idx_consultations_case ON consultations (case_id);
CREATE INDEX idx_consultations_inquiry ON consultations (inquiry_id);
CREATE INDEX idx_assessments_doctor ON treatment_assessments (doctor_id);
CREATE INDEX idx_assessments_patient ON treatment_assessments (patient_id);
CREATE INDEX idx_quotations_case ON quotations (case_id);
CREATE INDEX idx_quotations_doctor ON quotations (doctor_id);
CREATE INDEX idx_follow_ups_doctor ON follow_ups (doctor_id);
CREATE INDEX idx_follow_ups_inquiry ON follow_ups (inquiry_id);
CREATE INDEX idx_reviews_patient ON reviews (patient_id);
CREATE INDEX idx_reviews_hospital ON reviews (hospital_id);
CREATE INDEX idx_reviews_treatment ON reviews (treatment_id);
CREATE INDEX idx_reviews_country ON reviews (country_id);
CREATE INDEX idx_leads_country ON leads (country_id);
CREATE INDEX idx_leads_treatment ON leads (treatment_id);
CREATE INDEX idx_accommodations_hospital ON accommodations (near_hospital_id);
CREATE INDEX idx_travel_bookings_patient ON travel_bookings (patient_id);
CREATE INDEX idx_transport_bookings_patient ON transport_bookings (patient_id);
CREATE INDEX idx_accommodation_bookings_patient ON accommodation_bookings (patient_id);
CREATE INDEX idx_accommodation_bookings_place ON accommodation_bookings (accommodation_id);
CREATE INDEX idx_invoices_hospital ON invoices (hospital_id) WHERE hospital_id IS NOT NULL;
CREATE INDEX idx_invoices_quotation ON invoices (quotation_id) WHERE quotation_id IS NOT NULL;
CREATE INDEX idx_webhook_events_payment ON payment_webhook_events (payment_id) WHERE payment_id IS NOT NULL;

-- Link rows are only added or removed, so they carry the moment they were made and nothing else.
ALTER TABLE role_permissions ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE hospital_specialties ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE doctor_specialties ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE inquiry_documents ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
