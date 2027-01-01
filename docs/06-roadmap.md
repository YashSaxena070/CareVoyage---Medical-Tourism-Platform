# 6. Development roadmap

Each phase ends with a working, testable system: migrations applied, API tests green, screens usable.

| Phase | Delivers | Done when | Status |
| --- | --- | --- | --- |
| **1. Foundation** | Sign-in with token rotation and second factor, public site, registration, country detection, currency display, treatment, hospital and doctor listings, cost comparison | A visitor can compare a treatment, register, confirm their email and sign in | built |
| **2. Onboarding** | Consent, private document upload with scanning, verification workflow, patient dashboard, verifier queue | A case moves PENDING → UNDER_REVIEW → VERIFIED, and a document is unreachable without authorization | built |
| **3. Healthcare workflow** | Provider approval, inquiry workflow, slots, consultations, assessments, quotations with PDF | An inquiry becomes a scheduled consultation, an assessment and a comparable quotation | built |
| **4. Agency operations** | Coordinator CRM, automatic assignment, tasks, notes, messaging, audit | A verified patient has a coordinator who can work the whole case from one screen | built |
| **5. Travel** | Accommodation, transport, flights, visa, itinerary, travel partner portal | A partner can fulfil a pickup without seeing any medical data | built |
| **6. Payments** | Invoices, gateway, idempotent webhooks, refunds | The same webhook delivered twice changes the balance once | built and tested in the test mode of Razorpay, real payments need your activated account |
| **7. AI** | Multilingual assistant, extraction, missing documents, administrative summaries, discovery, drafting, cost explanation | Every feature works without an LLM key, and nothing is sent to an LLM without consent | built and tested with a model at Groq, text of patients needs a contract |
| **8. Production** | Hardening checks, CI/CD, monitoring, backup and restore, load test, compliance review | The checklist in [08-operations.md](08-operations.md) is signed off | code built, reviews below open |
| **9. Real services and the journey** | Case numbers and the journey in 16 steps with history, check of every document, Stripe next to Razorpay, Resend, maps and hotels from OpenStreetMap, moving consultations, start of treatment, escalation, tickets and rooms in the travel plan | One case is played through from the registration to the follow-up, and every change is in the history | built. Razorpay was tested in its test mode, Stripe and Resend only against stand-ins until there are keys |

## Work that needs people, not code

These cannot be finished by a developer alone and are the usual cause of a delayed launch:

1. **Legal**: agency agreements with hospitals, facilitator registration rules, privacy counsel for the DPDP Act, GDPR, UK GDPR and Gulf health-data rules, refund terms, texts of the privacy policy and the terms.
2. **Data**: signed hospital profiles, accreditation certificates, doctor registration numbers, real price ranges with a named source and date. A new production database has **no** treatments, prices, hospitals or doctors.
3. **Accounts**: Razorpay with international payments. Stripe, if you want it: businesses in India need an invitation and an approved purpose code. Resend or another email service with your domain, a Jitsi server, WhatsApp Business verification and approved templates, SPF, DKIM and DMARC for the domain, a MaxMind licence, a contract with the LLM provider that covers health data and its retention.
4. **Clinical review**: every treatment page, every disclaimer, and the 3D models with their short texts looked at and approved by a licensed clinician.
5. **Security**: an independent penetration test before real patient data is accepted.
6. **Translation**: a native speaker with medical experience reads the German, French and Arabic texts.

## Later

* The next steps of the assistant, for example a language model that is approved for texts of patients. It will never diagnose or decide.
* Flight, hotel, transport and identity check APIs behind the existing forms, for example with the booking `source` field.
* Hospital information system integration (HL7 FHIR) for discharge summaries.
* Staff dashboards in more languages.
* A dedicated search engine if PostgreSQL full-text search stops being enough.
* Native mobile apps using the same API.
