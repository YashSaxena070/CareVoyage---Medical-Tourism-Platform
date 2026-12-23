-- Reference data every environment needs. No hospitals, doctors, prices or people here.
INSERT INTO roles (code, name, description, mfa_required) VALUES
    ('PATIENT', 'Patient', 'International patient using the platform for their own care', false),
    ('HOSPITAL_ADMIN', 'Hospital administrator', 'International desk of one partner hospital', true),
    ('DOCTOR', 'Doctor', 'Licensed doctor working at a partner hospital', true),
    ('AGENCY_COORDINATOR', 'Agency coordinator', 'CareVoyage staff member looking after assigned patients', true),
    ('TRAVEL_PARTNER', 'Travel partner', 'External partner fulfilling stays and transport', true),
    ('SUPER_ADMIN', 'Super administrator', 'Runs the whole platform', true);

INSERT INTO permissions (code, description) VALUES
    ('patient.self', 'Manage own profile, documents, consent, inquiries and bookings'),
    ('patient.read', 'Read patient records'),
    ('patient.assign', 'Assign or change a patient''s coordinator'),
    ('verification.review', 'Review identity and document completeness'),
    ('inquiry.triage', 'Check documents, propose hospitals and forward inquiries'),
    ('inquiry.hospital', 'Accept or decline cases forwarded to the hospital'),
    ('inquiry.clinical', 'Read authorized clinical cases'),
    ('hospital.manage', 'Manage hospital profile, packages and accreditations'),
    ('hospital.approve', 'Approve or suspend hospitals and accreditations'),
    ('doctor.manage', 'Manage the doctors of a hospital'),
    ('doctor.approve', 'Approve or suspend doctors'),
    ('consultation.propose', 'Publish availability and propose consultation times'),
    ('consultation.conduct', 'Run consultations and write assessments'),
    ('quotation.write', 'Create and send quotations'),
    ('quotation.confirm', 'Clinically confirm a quotation'),
    ('followup.manage', 'Create and close follow-ups'),
    ('task.manage', 'Manage tasks, notes and calls'),
    ('message.agency', 'Message patients on behalf of the agency'),
    ('lead.manage', 'Handle website enquiries'),
    ('travel.manage', 'Manage itineraries and bookings'),
    ('travel.fulfil', 'Update assigned bookings and drivers'),
    ('invoice.manage', 'Create invoices and record payments'),
    ('refund.approve', 'Approve or reject refunds'),
    ('treatment.manage', 'Manage treatments, packages and price benchmarks'),
    ('user.manage', 'Manage accounts, roles and permissions'),
    ('settings.manage', 'Manage settings, exchange rates and integrations'),
    ('analytics.read', 'Read platform analytics'),
    ('audit.read', 'Read the audit trail'),
    ('review.moderate', 'Moderate patient reviews'),
    ('ai.assist', 'Use administrative AI tools');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM (VALUES
    ('PATIENT', ARRAY['patient.self']),
    ('HOSPITAL_ADMIN', ARRAY['inquiry.hospital', 'hospital.manage', 'doctor.manage', 'consultation.propose', 'quotation.write']),
    ('DOCTOR', ARRAY['inquiry.clinical', 'consultation.propose', 'consultation.conduct', 'quotation.confirm', 'followup.manage']),
    ('AGENCY_COORDINATOR', ARRAY['patient.read', 'verification.review', 'inquiry.triage', 'followup.manage', 'task.manage',
        'message.agency', 'lead.manage', 'travel.manage', 'invoice.manage', 'ai.assist']),
    ('TRAVEL_PARTNER', ARRAY['travel.fulfil']),
    ('SUPER_ADMIN', ARRAY['patient.read', 'patient.assign', 'verification.review', 'inquiry.triage', 'hospital.manage',
        'hospital.approve', 'doctor.manage', 'doctor.approve', 'quotation.write', 'followup.manage', 'task.manage',
        'message.agency', 'lead.manage', 'travel.manage', 'invoice.manage', 'refund.approve', 'treatment.manage',
        'user.manage', 'settings.manage', 'analytics.read', 'audit.read', 'review.moderate', 'ai.assist'])
) AS m(role_code, permission_codes)
JOIN roles r ON r.code = m.role_code
JOIN permissions p ON p.code = ANY (m.permission_codes);

-- currency_code is the default DISPLAY currency, limited to the supported list
INSERT INTO countries (iso_code, name, currency_code, default_language, phone_code, time_zone, source_market, sort_order) VALUES
    ('US', 'United States', 'USD', 'en', '+1', 'America/New_York', true, 1),
    ('GB', 'United Kingdom', 'GBP', 'en', '+44', 'Europe/London', true, 2),
    ('CA', 'Canada', 'CAD', 'en', '+1', 'America/Toronto', true, 3),
    ('AU', 'Australia', 'AUD', 'en', '+61', 'Australia/Sydney', true, 4),
    ('DE', 'Germany', 'EUR', 'de', '+49', 'Europe/Berlin', true, 5),
    ('FR', 'France', 'EUR', 'fr', '+33', 'Europe/Paris', true, 6),
    ('AE', 'United Arab Emirates', 'AED', 'ar', '+971', 'Asia/Dubai', true, 7),
    ('SA', 'Saudi Arabia', 'SAR', 'ar', '+966', 'Asia/Riyadh', true, 8),
    ('IN', 'India', 'INR', 'en', '+91', 'Asia/Kolkata', false, 9),
    ('AT', 'Austria', 'EUR', 'de', '+43', 'Europe/Vienna', false, 20),
    ('BD', 'Bangladesh', 'USD', 'en', '+880', 'Asia/Dhaka', false, 21),
    ('BE', 'Belgium', 'EUR', 'fr', '+32', 'Europe/Brussels', false, 22),
    ('ET', 'Ethiopia', 'USD', 'en', '+251', 'Africa/Addis_Ababa', false, 23),
    ('IE', 'Ireland', 'EUR', 'en', '+353', 'Europe/Dublin', false, 24),
    ('IQ', 'Iraq', 'USD', 'ar', '+964', 'Asia/Baghdad', false, 25),
    ('KE', 'Kenya', 'USD', 'en', '+254', 'Africa/Nairobi', false, 26),
    ('KW', 'Kuwait', 'USD', 'ar', '+965', 'Asia/Kuwait', false, 27),
    ('NG', 'Nigeria', 'USD', 'en', '+234', 'Africa/Lagos', false, 28),
    ('NP', 'Nepal', 'USD', 'en', '+977', 'Asia/Kathmandu', false, 29),
    ('NZ', 'New Zealand', 'USD', 'en', '+64', 'Pacific/Auckland', false, 30),
    ('OM', 'Oman', 'USD', 'ar', '+968', 'Asia/Muscat', false, 31),
    ('QA', 'Qatar', 'USD', 'ar', '+974', 'Asia/Qatar', false, 32),
    ('SG', 'Singapore', 'USD', 'en', '+65', 'Asia/Singapore', false, 33),
    ('CH', 'Switzerland', 'EUR', 'de', '+41', 'Europe/Zurich', false, 34),
    ('TZ', 'Tanzania', 'USD', 'en', '+255', 'Africa/Dar_es_Salaam', false, 35);

-- Used only until the first live fetch succeeds. The provider name is shown next to every converted price.
INSERT INTO currency_rates (id, quote_currency, rate, provider, fetched_at) VALUES
    (gen_random_uuid(), 'INR', 1, 'Base currency', '2026-01-01T00:00:00Z'),
    (gen_random_uuid(), 'USD', 0.0112000000, 'Built-in fallback, not live', '2026-01-01T00:00:00Z'),
    (gen_random_uuid(), 'GBP', 0.0084000000, 'Built-in fallback, not live', '2026-01-01T00:00:00Z'),
    (gen_random_uuid(), 'EUR', 0.0096000000, 'Built-in fallback, not live', '2026-01-01T00:00:00Z'),
    (gen_random_uuid(), 'CAD', 0.0156000000, 'Built-in fallback, not live', '2026-01-01T00:00:00Z'),
    (gen_random_uuid(), 'AUD', 0.0171000000, 'Built-in fallback, not live', '2026-01-01T00:00:00Z'),
    (gen_random_uuid(), 'AED', 0.0411000000, 'Built-in fallback, not live', '2026-01-01T00:00:00Z'),
    (gen_random_uuid(), 'SAR', 0.0420000000, 'Built-in fallback, not live', '2026-01-01T00:00:00Z');

INSERT INTO specialties (slug, name, description, sort_order) VALUES
    ('cardiology', 'Cardiology', 'Bypass surgery, valve procedures and coronary interventions performed by cardiac teams.', 1),
    ('orthopedics', 'Orthopedics', 'Joint replacement, ligament repair and sports injury surgery with structured rehabilitation.', 2),
    ('oncology', 'Oncology', 'Cancer surgery, systemic therapy and transplant programmes led by tumour boards.', 3),
    ('neurology', 'Neurology', 'Brain and nervous system procedures, including tumour surgery and movement disorder care.', 4),
    ('dental', 'Dental treatments', 'Implants, crowns and full-mouth rehabilitation planned across one or two visits.', 5),
    ('cosmetic-plastic-surgery', 'Cosmetic and plastic surgery', 'Reconstructive and aesthetic procedures with careful pre-operative counselling.', 6),
    ('fertility', 'Fertility treatments', 'IVF and related treatment provided under Indian assisted reproduction law.', 7),
    ('ophthalmology', 'Ophthalmology', 'Cataract, refractive and retinal procedures, most of them day care.', 8),
    ('gastroenterology', 'Gastroenterology', 'Digestive, liver and gallbladder conditions, often treated with keyhole surgery.', 9),
    ('organ-transplantation', 'Organ transplantation', 'Living-donor transplants, subject to Indian law and authorisation committee approval.', 10),
    ('spine-surgery', 'Spine surgery', 'Disc, stenosis and deformity surgery with early mobilisation.', 11),
    ('bariatric-surgery', 'Bariatric surgery', 'Metabolic and weight-loss surgery with long-term nutrition follow-up.', 12);

INSERT INTO system_settings (setting_key, value, value_type, description) VALUES
    ('agency.name', 'CareVoyage Medical Facilitation', 'STRING', 'Legal name printed on agency invoices'),
    ('agency.support_email', 'care@carevoyage.example', 'STRING', 'Public support email. Replace before launch'),
    ('agency.support_phone', '+91 00000 00000', 'STRING', 'Public support phone. Replace before launch'),
    ('agency.address', 'Registered office address to be added before launch', 'STRING', 'Address printed on invoices and the contact page'),
    ('agency.tax_id', 'GSTIN to be added before launch', 'STRING', 'Tax registration printed on agency invoices'),
    ('pricing.agency_fee_percent', '6', 'NUMBER', 'Agency service fee as a percentage of the treatment estimate'),
    ('pricing.agency_fee_min_inr', '25000', 'NUMBER', 'Lowest agency service fee in INR'),
    ('pricing.agency_fee_max_inr', '150000', 'NUMBER', 'Highest agency service fee in INR'),
    ('pricing.agency_tax_percent', '18', 'NUMBER', 'Tax added to agency service invoices. Confirm with your tax adviser'),
    ('retention.identity_months', '12', 'NUMBER', 'Months an identity document is kept after upload'),
    ('retention.medical_months', '36', 'NUMBER', 'Months a medical or discharge document is kept after upload'),
    ('consultation.join_early_minutes', '15', 'NUMBER', 'Minutes before the start when the meeting link is released'),
    ('policy.version', '2026-12', 'STRING', 'Version recorded with every consent'),
    ('coordinator.auto_assign', 'true', 'BOOLEAN', 'Assign a coordinator automatically when a patient is verified');

INSERT INTO faqs (category, question, answer, featured, sort_order) VALUES
    ('Getting started', 'Is CareVoyage a hospital?', 'No. CareVoyage is a medical facilitation agency. We introduce you to partner hospitals in India, organise consultations and quotations, and look after travel and follow-up. Doctors and hospitals make every medical decision.', true, 1),
    ('Getting started', 'What does CareVoyage charge?', 'We charge a service fee that is shown separately from hospital charges in every comparison and on its own invoice. Your hospital bill is never mixed with our fee.', true, 2),
    ('Getting started', 'Can I speak to a doctor before I travel?', 'Yes. Once you submit an inquiry and agree to share your reports, a partner hospital reviews your case and offers times for a video consultation. Times are shown in your own time zone.', true, 3),
    ('Costs', 'Are the prices on this website quotations?', 'No. Website prices are either market benchmarks or indicative hospital packages, and each one shows its source and when it was last checked. A quotation is prepared by a hospital for you personally after it has reviewed your case.', true, 4),
    ('Costs', 'Why can the final bill differ from the quotation?', 'A quotation is based on the information available before treatment. Findings during surgery, a longer stay or extra tests can change the cost. The quotation lists what is excluded and how long it is valid.', false, 5),
    ('Costs', 'Which currency will I pay in?', 'Hospitals quote in Indian rupees. We show an estimate in your currency together with the exchange rate, its provider and its time. Your bank or card may apply a different rate.', false, 6),
    ('Documents and privacy', 'Who can see my medical records?', 'Only you, your assigned coordinator, and the hospitals you have agreed to share them with for a specific inquiry. You can withdraw that consent at any time and access stops immediately.', true, 7),
    ('Documents and privacy', 'Why do you need my passport?', 'We check your identity before a hospital reviews your case and use it to help with visa paperwork. This is an identity check only. It says nothing about whether you are medically suitable for a treatment.', false, 8),
    ('Documents and privacy', 'How are my files protected?', 'Files are encrypted, scanned for malware and kept in private storage. They have no public address. Each download uses a link that stops working after two minutes, and every access is logged.', false, 9),
    ('Travel', 'Do I need a visa for treatment in India?', 'Most visitors do. Many nationalities can apply online for an e-Medical visa, and companions can apply for a medical attendant visa. Rules change, so always check the official Indian visa website. Your coordinator helps you prepare the documents.', true, 10),
    ('Travel', 'Can a family member travel with me?', 'Yes. Tell us how many people will travel with you. We look for rooms near the hospital that suit a companion and include them in the itinerary.', false, 11),
    ('Travel', 'How long will I need to stay in India?', 'It depends on the treatment and on how you recover. Each treatment page gives an indicative range. Your doctor decides when you are fit to fly.', false, 12),
    ('Care and safety', 'How do you check hospitals and doctors?', 'A hospital or doctor appears as verified only after an administrator has reviewed the profile and credentials. Accreditations are shown only when we hold a certificate number that is still valid.', true, 13),
    ('Care and safety', 'What happens after I go home?', 'Your doctor can schedule follow-ups with instructions. You answer in your dashboard, and your coordinator arranges a call if something needs attention. For an emergency, contact your local emergency services first.', true, 14),
    ('Care and safety', 'What if the doctor says I am not suitable?', 'Then the hospital will not issue a quotation for that treatment. The doctor explains why and may suggest tests or alternatives to discuss with your own doctor.', false, 15),
    ('Costs', 'How and when do I pay?', 'We invoice our service fee after you accept a quotation. You can pay it online or by bank transfer. Hospital charges are paid directly to the hospital under the payment terms in its quotation. We never ask for card details by email or message.', false, 16),
    ('Travel', 'Can I get help with translation?', 'Yes. Tell us which language you speak. We look for a doctor who speaks it or arrange an interpreter for consultations and your stay. You see the price of an interpreter before you agree to it.', false, 17);
