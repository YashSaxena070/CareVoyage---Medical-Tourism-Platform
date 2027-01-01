# 3. Module breakdown

## 3.1 Backend (`backend/src/main/java/com/carevoyage`)

Each module owns its tables, and the rules for them live in its service. Other modules load its entities to link to them
and ask its service, or publish an event, when something has to change. Lists, dashboards and exports are read-only SQL
projections and may join tables of several modules.

A few operations cut across modules on purpose and write directly: `auth` keeps the sign-in fields of `users`,
`travel` plans the stays of `accommodation`, `ReminderJob` marks what was sent, and `DataRightsServiceImpl` erases a patient
everywhere in one transaction.

Controllers never touch a repository or SQL, every service sits behind an interface, and SQL is never put together from user
input. `CodeStructureTest` fails the build otherwise.

| Package | Owns | Responsibility |
| --- | --- | --- |
| `auth` | refresh_tokens, one_time_codes, mfa_recovery_codes | Registration, email confirmation, sign-in, second factor (TOTP), token rotation, sessions, passwords |
| `user` | users, roles, permissions, role_permissions, hospital_staff | Accounts, invitations for staff, role and permission matrix |
| `patient` | patient_profiles, patient_journeys, journey_history, data_requests | Profile, dashboard, case number and journey in 16 steps, data export and deletion |
| `verification` | identity_verifications, identity_verification_events | PENDING → UNDER_REVIEW → VERIFIED / REJECTED / RESUBMISSION_REQUIRED |
| `consent` | patient_consents | Grant, revoke and check consent, per hospital and inquiry |
| `medicaldocument` | medical_documents | Upload checks, malware scan, page count (PDFBox), check by the agency, better versions, private storage, signed addresses, retention |
| `hospital` | hospitals, hospital_accreditations, hospital_specialties, hospital_treatments, hospital_images | Profiles, certificates, packages, photos, approval |
| `doctor` | doctors, doctor_specialties | Profiles, credentials, approval |
| `treatment` | specialties, treatments | Catalogue and full-text search |
| `pricing` | countries, currency_rates, treatment_benchmarks, travel_cost_estimates | Country detection, exchange rates, cost comparison |
| `inquiry` | treatment_inquiries, inquiry_documents, inquiry_hospitals, leads | From the request to the hospital and back, enquiries of visitors |
| `consultation` | consultation_slots, consultations, treatment_assessments, follow_ups | Free times, appointments, protected meeting links, assessments, follow-ups |
| `quotation` | quotations, quotation_items | Quotation lifecycle, comparison, PDF |
| `coordinator` | coordinators, patient_assignments, tasks, internal_notes, patient_contacts, conversations, messages | Case management, automatic assignment, tasks with escalation, calls, messages |
| `travel` | travel_partners, travel_itineraries, travel_bookings, transport_bookings, airports | Itinerary, flights, visa, transport, drivers, partner portal, places for the maps, hotels near a hospital |
| `accommodation` | accommodations, accommodation_bookings | Places to stay and bookings |
| `payment` | invoices, invoice_items, payments, refunds, payment_webhook_events | Invoices, Razorpay and Stripe behind `PaymentGateway`, choice of the gateway (`GatewayRouter`), idempotent webhooks, refunds, reconciliation |
| `notification` | notifications | Outbox with retries, email (Resend or SMTP behind `EmailSender`), WhatsApp, in-app, reminders, topics that a person switched off |
| `review` | reviews | Patient stories, moderation |
| `content` | faqs | Questions and answers |
| `analytics` | (read only) | Dashboards and reports |
| `audit` | audit_logs | Append-only audit trail |
| `ai` | document_extractions, document_requirements | Consent gate and client of the isolated AI service, checklist of the papers a treatment needs |
| `demo` | (dev and test only) | Plays fictional patients through the real services |
| `common` | system_settings | Errors, paging, encryption, storage, rate limits, PDF base, access policy, jobs |
| `config` | | Security, OpenAPI, caching, scheduling, production readiness check |

Inside a module: `entity`, `repository`, `dto`, `service` (interface and `Impl`), `web` (controllers).
Controllers only translate HTTP; validation is on DTOs; rules live in services.

### Main dependencies

```mermaid
flowchart TD
    auth --> user
    patient --> user
    verification --> patient & medicaldocument
    inquiry --> patient & consent & hospital & treatment & medicaldocument & verification
    consultation --> inquiry & doctor
    quotation --> inquiry & consultation & pricing
    coordinator --> patient & verification
    travel --> patient & accommodation
    payment --> patient & quotation & pricing
    pricing --> treatment & hospital
    ai --> consent & medicaldocument
    notification --> user
    auth & patient & inquiry & consultation & quotation & travel & payment -.-> notification & audit
```

## 3.2 Frontend (`frontend`)

| Path | Purpose |
| --- | --- |
| `app/(public)` | Public pages, rendered on the server for search engines, in four languages |
| `app/(auth)` | Sign-in, registration, email confirmation, password reset |
| `app/patient`, `hospital`, `doctor`, `coordinator`, `travel-partner`, `admin`, `account` | Dashboards, each with its own layout and guard |
| `proxy.ts` | Language of the address, content security policy, sends visitors without a session to the sign-in page |
| `components/ui` | shadcn/ui primitives |
| `components/site`, `components/workspace`, `components/form` | Building blocks of the website, of the dashboards, and of all forms |
| `components/map` | Places as a list, the map (Leaflet, OpenStreetMap) opens with a click, and a field that takes a position from the map |
| `features/*` | Feature components grouped by domain |
| `features/organ` | The 3D view of a specialty: `atlas.ts` says which model and which place belong to a treatment, `renderer.ts` draws it, `specialty-stage.tsx` is the window around it on `/treatments`, `heart-stage.tsx` the beating heart of the home page |
| `app/styles` | Look and movement of the website: `parts.css`, `stage.css`, `motion.css` |
| `tools/organs` | Makes the 3D models, their pictures and the background, see below |
| `hooks` | Loading data (TanStack Query), time zones, state in the address |
| `services` | Upload, checkout, consultation and calendar helpers around the API client |
| `lib` | API client with silent token refresh, formats, labels; `lib/server` for server-rendered data |
| `i18n` | Dictionaries for English, German, French and Arabic. Staff dashboards are in English |
| `types/api.ts` | Generated from the Java records by `scripts/generate-api-types.mjs`, checked in CI |
| `validations` | Zod schemas, mirrored from the backend rules |

**3D models.** Each model is a formula in `tools/organs/models`. Nothing was bought or copied, and no model comes
from another server. `npm run organs -- heart` computes a model again, `npm run organs:posters -- heart` takes its still pictures with an
installed Edge or Chrome, `npm run organs:scene` paints the background. The names of the files in `public/organs` contain a checksum,
so browsers may keep them for a year. A new specialty gets the double helix until `atlas.ts` names a model for it. Texts for the places
are in `i18n/<language>/organs.ts`, and a test makes sure that no language misses one. The picture tool also writes down how far a model
reaches to the side when somebody turns it (`reach` in `models.json`). `app/styles/stage.css` gives it the room between the text and the
cards (`--room`), so a model never covers any letters.

**Movement.** Nothing depends on it. Without a graphics card, or when the browser saves data, the still picture stays, its places can be
chosen as before, and the buttons for turning disappear. The system setting for less motion stops all animations, and so does the pause
button below the model. Sections that are far away from the screen are neither drawn nor moved (`.rests`); `components/site/resting.ts`
measures them once, so that the page knows its length. Prices and chart bars never depend on an animation. If the scripts of a page do
not arrive, all texts show themselves after six seconds.

## 3.3 AI service (`ai-service`)

| Module | Purpose |
| --- | --- |
| `app/main.py`, `app/dependencies.py` | FastAPI app, internal token check, health |
| `app/routers` | assistant, documents, drafting, discovery |
| `app/services/llm.py`, `providers` | LLM client with a deadline and a disabled mode, Claude or an open model at Groq |
| `app/services/ocr.py` | PDF text layer, then OCR |
| `app/services/redaction.py` | Removes identifiers before any text leaves the network |
| `app/services/extraction.py` | Kind of document, dates and administrative fields without an LLM |
| `app/services/guardrails.py` | Blocks diagnosis and advice, adds the disclaimer |
| `app/services/pages.py`, `knowledge.py`, `drafts.py`, `explain.py` | Basic questions with their page, answers, drafts and explanations that work without an LLM |

Every feature works without an LLM. It is switched on by `AI_LLM_ENABLED`, and text of patients is only used with
`AI_LLM_PATIENT_DATA` **and** the consent of the patient.
