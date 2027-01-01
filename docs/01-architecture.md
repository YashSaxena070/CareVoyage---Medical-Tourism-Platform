# 1. System architecture

CareVoyage connects international patients with partner hospitals and doctors in India and runs the
whole journey: inquiry, consultation, quotation, travel, payment and follow-up.

It is a **modular monolith** (one Spring Boot deployable, strict package boundaries) with one deliberately
isolated satellite, the Python AI service. Nothing else is a separate service in version 1.

## 1.1 Containers

```mermaid
flowchart LR
    B[Browser]
    subgraph Server["Application server (Docker Compose)"]
        P["Caddy<br/>certificates, size limits, clean logs"]
        FE["Next.js 16<br/>public website and six dashboards"]
        BE["Spring Boot 4.1 modular monolith<br/>REST /api/v1"]
        AI["FastAPI AI service<br/>no database, no public route"]
        AV[ClamAV]
    end
    subgraph Data["Data network, no way in from outside"]
        PG[(PostgreSQL 18)]
        RD[(Redis 8)]
    end
    S3[(Private S3 bucket<br/>encrypted)]
    subgraph Providers["External providers"]
        FX[Exchange-rate API]
        PAY[Razorpay and Stripe]
        MAIL[Resend or SMTP]
        WA[WhatsApp Cloud API]
        VID[Your video server]
        LLM[LLM API]
        OSM[OpenStreetMap]
    end
    B -- "https" --> P
    P -- "pages" --> FE
    P -- "/api/v1" --> BE
    FE -- "public data for server-rendered pages" --> BE
    BE --> PG & RD & S3 & AV
    BE -- "internal token" --> AI
    AI -- "redacted text, only with the patient's consent" --> LLM
    BE --> FX & PAY & MAIL & WA & VID
    BE -- "position of a hospital: hotels nearby" --> OSM
    PAY -- "signed webhooks" --> P
    B -. "signed address, valid 2 minutes" .-> S3
    B -. "map pictures, only after a click" .-> OSM
```

On a developer's computer without Docker there is no Caddy. The Next.js server then forwards `/api/v1` to the backend.
In both cases the browser only ever talks to one origin.

## 1.2 Why these choices

| Decision | Reason | Trade-off accepted |
| --- | --- | --- |
| Modular monolith | One transaction can cover inquiry, consent and audit. Small team, one deploy. | Module borders are kept by tests and review, not by the network. |
| AI in its own process | Different runtime (OCR, Python), untrusted output, and it must never see the database. | One extra container. |
| One origin for website and API | No CORS surface; the refresh cookie stays first-party with `SameSite=Strict`. | The proxy has to know both. |
| Access token in memory, refresh token in an httpOnly cookie | A script injection cannot read a long-lived credential from storage. | A page reload costs one refresh call. |
| INR as the only stored money currency | Hospital quotations and settlement are in INR; one source of truth. | Every display conversion must carry its rate, provider and timestamp. |
| Notifications through a database outbox | A notification is saved in the same transaction as the event that caused it, then sent with retries. One-time codes overtake everything else that waits. | Delivery is a few seconds later. |
| Provider interfaces (payment, email, video, storage, exchange rates, WhatsApp, malware) | Each integration can be swapped by configuration. | A thin layer of indirection. |
| Two payment gateways behind one interface | Razorpay is the rule for INR, Stripe can take foreign currencies. If the preferred one does not answer, the other one steps in. Invoices, refunds and reports know only payments. | Two accounts and two sets of rules. Each payment names its gateway. |
| One journey per patient with its own case number | The step follows from what really happened (a quotation arrived, the hospital admitted the patient), and every change is kept. | People can only correct what is theirs, see [04-roles-and-permissions.md](04-roles-and-permissions.md). |
| JPA for writes, plain SQL for lists | Rules live in entities and services; lists need one fast query over several tables. | Read-only SQL may join tables of other modules. |
| Caddy as proxy | Certificates renew by themselves, HTTP/3, a configuration of one page. | Less known than nginx. |
| SeaweedFS as S3 replacement for development | MinIO no longer publishes free images. | Production uses a real S3 service, or your own MinIO server with `S3_ENDPOINT` and `S3_PATH_STYLE=true`, never this container. |

## 1.3 Request path for a protected call

```mermaid
sequenceDiagram
    participant B as Browser
    participant X as Caddy
    participant F as Security filters
    participant C as Controller
    participant S as Service
    participant P as AccessPolicy
    participant D as PostgreSQL
    B->>X: GET /api/v1/documents/{id}/download-url (Bearer token)
    X->>F: with the visitor's address
    F->>F: rate limit, verify JWT, load account status + permissions
    F->>C: AuthUser principal
    C->>S: @PreAuthorize permission check
    S->>P: is THIS user allowed THIS record?
    P->>D: ownership / active assignment / active consent
    S->>D: write audit_logs row
    S-->>B: signed URL, valid 120 seconds
```

Every sensitive endpoint passes **three** checks: the role for the address (`SecurityConfig`), the permission for the
action (`@PreAuthorize`) and the resource check for the record (`AccessPolicy`). The website hides what a role cannot use,
but nothing depends on that.

## 1.4 Localization and pricing flow

1. The language is part of the address (`/`, `/de`, `/fr`, `/ar`), so that search engines find each version. The first visit follows the language of the browser.
2. The backend finds the country in this order: header of a trusted CDN, local MaxMind database, region in `Accept-Language`, configured default. The address of the visitor is **not** stored and not sent to a third party.
3. Country and currency can be changed at any time. The choice is kept in two cookies (`cv_country`, `cv_currency`) and always wins.
4. Prices are stored in INR. Conversions use the latest `currency_rates` row, and the answer always contains rate, provider and time.
5. The comparison engine keeps three things apart, in the database and on screen:
   * **Market benchmark** (`treatment_benchmarks`): what a treatment typically costs in a country, with source, reliability and date of last verification.
   * **Hospital estimate** (`hospital_treatments`): an indicative package range published by one hospital and approved by an administrator.
   * **Quotation** (`quotations`): issued by a hospital for one patient after a medical review. Only this is ever called a quotation, and it stays "provisional" until hospital and doctor confirmed it.
6. Flight, visa and accommodation come from `travel_cost_estimates`, one row for each country, with the same evidence as a benchmark. Where a row is missing, the total is called "treatment and our fee", and no saving is calculated.
7. Public answers are kept in Redis and in the memory of the website, because every page needs many of them. Both copies belong to a version number (`GET /public/version`). It starts anew with every change of the catalogue, a price, a setting or a review, and at midnight. So a hospital that an administrator takes off the website is gone within about two seconds.

## 1.5 Clinical safety boundaries

* No component produces a diagnosis, a treatment recommendation or an eligibility decision.
* `treatment_assessments` can only be written by the `DOCTOR` who ran the consultation.
* Identity verification (agency) and medical eligibility (doctor) are different tables, statuses and screens.
* Agency staff see which documents are missing, not the doctor's clinical text. They check whether a document is readable, complete and of the right kind, never what it means.
* Consultation, admission, treatment and discharge are steps of a journey that only the doctor and the hospital can report.
* Text that was read from a scan (Tesseract) is a reading aid for the agency. It is stored with the document and never turned into a finding.
* AI output carries a flag and the label "informational only", and is never copied into an assessment.

## 1.6 Environments

| | dev | test | prod |
| --- | --- | --- | --- |
| Database | Docker or a local cluster | Embedded PostgreSQL | PostgreSQL on the server with nightly encrypted backups, or managed |
| Cache, limits, second factor | Redis, or memory | Memory, one suite with Redis | Redis (required) |
| Object storage | SeaweedFS container, or an encrypted local folder | Encrypted temporary folder | Private S3 bucket (required) |
| Malware scan | Signature check, ClamAV optional | Signature check | ClamAV (required, fails closed) |
| Payments | Sandbox gateway, or the test modes of Razorpay and Stripe | Sandbox gateway and stand-ins for both | Razorpay, optionally Stripe (sandbox refused at start) |
| Email | Mailpit, only shown in `/dev/outbox`, or Resend | Recorded | Resend or SMTP (one of them required) |
| Video | Public Jitsi server, rooms with secret names | The same | Your own Jitsi server with signed access (required) |
| Demo data | Loaded, labelled as fictional | Loaded | Never loaded |
| Second factor for staff | Optional | Optional | Enforced |

`ProductionReadinessCheck` refuses to start the `prod` profile with a development secret, the sandbox gateway,
local storage, no malware scanner, demo data and more. It lists everything that is wrong at once.

## 1.7 Growing

The backend keeps no state in memory that matters: sessions are in PostgreSQL, limits and sign-in steps in Redis, files in S3.
Scheduled jobs take a PostgreSQL advisory lock, and the outbox skips rows that another instance is sending.
So a second instance needs a load balancer and nothing else. The order that usually makes sense:

1. Managed PostgreSQL and Redis (leave `COMPOSE_PROFILES` empty, set `DATABASE_URL` and `REDIS_URL`).
2. A CDN in front of the website, with `TRUSTED_PROXIES` and `GEO_COUNTRY_HEADER`.
3. Two or more application servers behind a load balancer.
4. Only then think about splitting a module off. The first candidate is `notification`.
