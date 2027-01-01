# 7. Security and privacy

What protects the data, where it is in the code, and what is still a task for people. Medical and identity data
are the most sensitive data there are, so every rule here fails closed: when a check cannot run, access is refused.

## 7.1 Requirements and where they are met

| Requirement | How | Where |
| --- | --- | --- |
| HTTPS everywhere | Caddy gets and renews certificates, HSTS for two years, the application refuses a public address without https | `deploy/Caddyfile`, `ProductionReadinessCheck` |
| Password hashing | Argon2id, at least 10 characters with a letter and a number | `SecurityConfig`, `StrongPasswordValidator` |
| Short-lived access tokens | 10 minutes, only in the memory of the browser tab | `TokenServiceImpl`, `frontend/lib/api.ts` |
| Rotation of refresh tokens | New token at each use, only its hash is stored. When an old one is used again, the whole session ends and is audited | `TokenServiceImpl` |
| Second factor for staff | TOTP, enforced in production, eight recovery codes, secrets encrypted | `MfaServiceImpl` |
| Guessing passwords or codes | 5 wrong attempts lock the account for 15 minutes; codes by email work 15 minutes and 5 times | `AuthServiceImpl`, `OneTimeCodeServiceImpl` |
| Role-based access and record checks | Three layers, see [04-roles-and-permissions.md](04-roles-and-permissions.md) | `SecurityConfig`, `AccessPolicy` |
| Rate limits | Per address and kind of request, shared through Redis | `RateLimitFilter` |
| Input validation | Bean Validation on every request, only the fields of the DTO are read, limits for the size of a request, SQL only with parameters | DTOs, `CodeStructureTest` |
| CSRF | The API needs a bearer token. The two addresses that use the cookie need a matching header, and the cookie is `SameSite=Strict` | `CookieCsrfFilter` |
| Script injection | Content security policy: only scripts with the nonce of this answer run. React escapes all text | `frontend/proxy.ts` |
| Forms sent too early | Until a page has started, its first script holds a form back. No form can write its fields, for example a password, into the address | `frontend/lib/early-input.ts` |
| Uploads | Size, real file type instead of the name, no active content in PDFs, malware scan before the file is stored. Hospitals receive only what the agency has accepted | `FileInspector`, `ClamAvScanner`, `DocumentServiceImpl` |
| Private files | Private bucket, addresses signed for 120 seconds, each opening is audited | `S3ObjectStorage`, `DocumentServiceImpl` |
| Encryption at rest | Storage service or KMS for files, AES-256-GCM in the application for medical text and secrets, encrypted disk and backups | `CryptoService`, `scripts/backup.sh` |
| Consent | Per hospital and inquiry, with the version of the policy, withdrawn at any time with immediate effect | `consent` |
| Audit trail | Who, what, which patient, from where. Append-only, also for the database user of the application | `audit`, migration `V10` |
| Backups | Encrypted every night with a key whose other half is not on the server | [08-operations.md](08-operations.md) |
| Secrets | Only from the environment. Development values are refused in production, CI searches for secrets | `ProductionReadinessCheck`, `ci.yml` |
| Payments | No card data ever reaches the platform. Signed, idempotent webhooks of Razorpay and Stripe, amount and currency compared with the gateway, a repeated request leads to one payment, reconciliation every 15 minutes, a trail of all steps | `payment` |
| Journey | Clinical steps only by the doctor and the hospital, each change with person and reason | `JourneyServiceImpl` |
| Video | Rooms only for booked consultations and their participants, with a signed pass that ends after the call | `JitsiVideoProvider` |
| Emails | No illness, treatment, hospital or amount in the text, only that there is something to read after signing in | `notifications.properties` (`outsideTitle`), `EmailTemplate` |
| Maps | Pictures come from OpenStreetMap only after a click. A list with the same places is always there. Positions are entered by people, addresses of patients are never looked up | `components/map`, `MapServiceImpl` |

## 7.2 Who sees which data

| Data | Patient | Coordinator | Hospital | Doctor | Travel partner | Administrator |
| --- | --- | --- | --- | --- | --- | --- |
| Identity documents | own | while checking, then only the own coordinator | never | never | never | yes, audited |
| Medical documents | own | assigned patients | forwarded case **and** consent | the same, only own cases | never | yes, audited |
| The patient's description of the illness | own | assigned patients | forwarded case and consent | own cases | never | yes, audited |
| Assessment of the doctor | the part written for the patient | only the outcome and the clearance for sightseeing | own hospital | own | never | outcome |
| Name, phone, times, places | own | assigned patients | own cases | own cases | own bookings | yes |

When a patient withdraws the consent, the hospital loses the records in the same moment, also in the middle of a case.

## 7.3 What the AI may see

1. The assistant on the website gets general questions only. It is told apart from the account of the patient, blocks questions about diagnosis and treatment, and sends people with an emergency to local emergency services.
2. Documents are read only after the patient switched on "AI processing", and never when they are identity documents.
3. The AI service has no database, no way to the internet unless a language model is switched on, and works without one.
4. With a language model, names, numbers, addresses and dates of birth are removed first. No automatic removal is perfect, so text of patients is sent only when `AI_LLM_PATIENT_DATA` is on **and** the patient agreed.
5. Answers are checked for medical advice, marked as informational and never stored as a medical finding.

Before you set `AI_LLM_PATIENT_DATA` with real patients you need a data processing agreement with the provider and its
retention terms. What each of them does with the text when nothing else was agreed (December 2026, check it again):

* **Claude**: Claude Opus 5.6 keeps inputs and outputs for 30 days, so it cannot be combined with zero data retention. Where that is required, choose `claude-opus-5-5` (`AI_MODEL`). Server-side fallbacks for refused answers are switched on in `ai-service/app/services/providers/claude.py`: another Claude model of the same provider then answers.
* **Groq**: inputs and outputs are not kept by default, but can stay in logs for up to 30 days when there is a fault or a suspicion of abuse. "Zero Data Retention" in the data controls of the account switches that off. The data is stored in the USA.

The privacy page says that an external language model can help with the answers of the assistant. Name the provider there in
your final version.

## 7.4 Rights of the patient

| Right | How |
| --- | --- |
| See and correct | Profile. Changed identity fields need a new check |
| Copy of the data | Privacy page, a JSON file at once |
| Withdraw consent | Privacy page, works at once |
| Deletion | Privacy page. An administrator decides, because running treatments, open payments and legal periods can stand against it |

A deletion runs in one transaction (`DataRightsServiceImpl`):

* The account is closed and all sessions end. Email address, password, phone number and second factor are removed, and the same address can register again.
* Messages, notes, descriptions of the illness, follow-up answers, stories, enquiries and notifications are deleted or overwritten, and hospitals lose their access.
* Files are erased in the following night.
* Invoices, payments, quotations, assessments and the audit trail stay, with the name and the **year** of birth, because the law demands it. Ask your lawyer for the exact periods.
* Backups still contain the data until they are overwritten (30 days). After restoring an older backup, repeat the deletions of the time since then. They are listed in the audit trail of the newer database as `DELETION_DECIDED`.

## 7.5 When a part is missing

| Missing | Effect |
| --- | --- |
| Malware scanner | Uploads are refused (`SCAN_UNAVAILABLE`), everything else works |
| Redis | Signed-in requests and the second factor are refused, public pages work without a cache, limits pass and write an error into the log |
| AI service | Assistant and helpers answer `AI_UNAVAILABLE`, no other function depends on it |
| Email service | Messages wait in the outbox and are sent later, five attempts. After that an administrator can send them again |
| Exchange-rate service | The last known rate with its date is shown |
| One payment gateway | The other one takes over, if it may take the currency. Otherwise no new payment. Running ones are settled by the reconciliation |
| Map or hotel search | The list of places stays, the search says that it is not available |

## 7.6 Rules for everybody who works on the code

* No real patient data in development, tests, tickets or screenshots. The demo data is fictional and marked.
* No secret in Git. `.env*` files are ignored, except the examples.
* A new address needs a role, a permission and a check of the record. `AccessControlIT` fails otherwise.
* A new field with medical text needs `@Convert(converter = EncryptedString.class)` and a place in the export and the erasure.
* Never write medical text, names or tokens into the log. The proxy removes query strings and headers from its log.
* A price without a source is not shown. A quotation without confirmation stays provisional.

## 7.7 Compliance review: what people still have to do

The code supports these laws, but it cannot fulfil them alone. Have each line checked before launch.

| Topic | Built in | Open |
| --- | --- | --- |
| India: DPDP Act and Rules | Consent with version, withdrawal, access, correction, deletion, audit | Notice in the languages of the law, grievance officer, breach plan with the notification periods |
| EU and UK: GDPR | Explicit consent for health data, export, deletion, minimal data, retention periods | Representative in the EU and the UK, transfer to India (standard contractual clauses, transfer assessment), impact assessment, record of processing |
| USA | Same protection as for everybody | Whether HIPAA applies to your role and your partners, laws of single states |
| UAE and Saudi Arabia | Same protection as for everybody | Health data laws restrict transfers abroad: ask before you accept patients |
| Hospitals | Role and consent model | Contracts about data protection, who is responsible for what |
| Facilitator rules in India | Address and tax number in the settings, agency fees apart from hospital charges | Registration, fees that must be shown, complaints |
| Processors | List of integrations in the administration | Contracts with hosting, email (Resend), WhatsApp, video, payments (Razorpay, Stripe) and LLM provider |
| Medical content | Disclaimers, no advice by software | Clinical review of all texts, in all languages |
| Penetration test | Automatic tests for access, uploads, headers and webhooks | Independent test, repeated every year |

## 7.8 If data was seen by the wrong person

1. **Stop it.** Suspend the account (administration → users) or take the website offline: `docker compose --env-file .env.production stop proxy`. Do not delete anything.
2. **Keep the evidence.** Save the logs (`docker compose --env-file .env.production logs --no-color > incident.log`) and make a backup.
3. **Find out what happened.** The audit trail can be searched by person, patient and time. `DOCUMENT_OPENED`, `PATIENT_OPENED` and `CASE_OPENED` show who saw what.
4. **Replace what is known to others.** A new `JWT_SECRET` and a restart end all access tokens. `UPDATE refresh_tokens SET revoked_at = now() WHERE revoked_at IS NULL` as the owner of the database also ends all sessions. Change passwords and keys of the providers. **Never change `ENCRYPTION_KEY`** without a plan, because the encrypted fields become unreadable.
5. **Tell the people.** The periods are short: 72 hours in the EU and the UK, and India requires a report to the Data Protection Board and to the people concerned. Your lawyer should have the texts ready before it happens.
