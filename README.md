# CareVoyage

A platform for an Indian medical facilitation agency. Patients from abroad compare treatment costs at home and in India,
send their records to partner hospitals with their consent, talk to doctors by video, receive quotations, and plan the whole
journey with a personal coordinator: visa, flights, hotel, rides, payment and follow-up.

| Part | Built with |
| --- | --- |
| Website and six dashboards | Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Recharts |
| Backend | Java 21, Spring Boot 4.1, Spring Security, Spring Data JPA, Flyway, OpenAPI |
| Data | PostgreSQL 18, Redis 8, private S3-compatible storage |
| AI service | Python 3.13, FastAPI, Tesseract OCR, optional language model (Claude) |
| Operations | Docker Compose, Caddy, GitHub Actions, Prometheus, Grafana, encrypted backups |

**Every hospital, doctor, price, patient and story in the demo data is fictional** and marked as such on the screen. A
production system starts without them.

## Start with Docker

Needs Docker with Compose, 8 GB of memory and about 10 GB of free disk space. The first build takes some minutes.

```bash
docker compose up --build
```

| Address | What |
| --- | --- |
| <http://localhost:3000> | Website and dashboards |
| <http://localhost:8025> | All emails that the platform sends |
| <http://localhost:3000/swagger-ui.html> | Description of the API |

`docker compose down --volumes` stops everything and deletes the demo data. Settings are optional, see [.env.example](.env.example).

## Start without Docker

Needs Java 21, Node 22, and the programs of PostgreSQL 16 or newer. An existing PostgreSQL server is not touched: the script
creates a private one in `.local/pgdata` on port 55432. On Windows use Git Bash for the scripts. One terminal each:

```bash
bash scripts/local-db.sh run
```

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

```bash
cd frontend && npm ci && npm run dev
```

On Windows without Git Bash the backend starts with `.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"`. Then open
<http://localhost:3000>. Emails are not sent: `http://localhost:8080/api/v1/dev/outbox?recipient=<address>` shows them. The API is
described at <http://localhost:8080/swagger-ui.html>.

`npm run dev` builds each page when you open it for the first time. The finished website is faster: `npm run build && npm start`.

The AI service is optional. Without it the assistant says that it is not available, and everything else works:

```bash
cd ai-service && python -m venv .venv && . .venv/bin/activate   # Windows: . .venv/Scripts/activate
pip install -r requirements.txt && uvicorn app.main:app --port 8000
```

Reading scans also needs [Tesseract](https://tesseract-ocr.github.io/tessdoc/Installation.html).

## Demo accounts

All addresses end with `@carevoyage.example`. They share one password, which is in
[application-dev.yml](backend/src/main/resources/application-dev.yml) (`carevoyage.demo.password`).

| Sign in as | Who | What you see |
| --- | --- | --- |
| `margaret.holloway` | Patient, United Kingdom | The whole journey behind her: knee replacement, follow-up |
| `daniel.whitford` | Patient, United States | Two quotations to compare for a heart operation |
| `claire.dubois` | Patient, France | Travel plan, open invoices to pay with the test gateway |
| `hannah.fraser` | Patient, Australia | A video consultation in two days |
| `layla.al.harbi` | Patient, Saudi Arabia | Times for a consultation to choose from |
| `thomas.bergeron` | Patient, Canada | In hospital for a heart valve |
| `omar.haddad` | Patient, United Arab Emirates | Has to send a document again |
| `jonas.keller` | Patient, Germany | Waits for the identity check |
| `coordinator`, `coordinator.arabic`, `coordinator.french` | Agency | Patients, identity checks, inquiries, travel, invoices |
| `desk.samavani`, `desk.palmgrove`, `desk.northlight`, `desk.harbourline`, `desk.tidewater`, `desk.rosestone`, `desk.banyan`, `desk.deccan` | Hospitals | Cases, quotations, doctors, packages, profile |
| `dr.raghunath`, `dr.venkataraman`, `dr.nallapati`, `dr.elavumkal`, … | Doctors | Cases, times, consultations, assessments |
| `travel`, `travel.north` | Travel partners | Rides and bookings, no medical data |
| `admin` | Administrator | Analytics, approvals, catalogue, accounts, roles, audit trail |

### A tour in ten minutes

1. **Visitor**: open the website, choose your country at the top, and compare the costs of a treatment. Market prices, hospital estimates and the source of each number are kept apart. Try `/de`, `/fr` and `/ar`.
2. **`daniel.whitford`**: compare two quotations side by side, look at the provisional one, open the PDF.
3. **`claire.dubois`**: travel plan, then pay an invoice with the test gateway.
4. **`coordinator`**: identity check of Jonas Keller. Start it, open the passport, confirm it. Then suggest hospitals for his inquiry.
5. **`jonas.keller`**: allow the hospital to see the records. Only now can the coordinator forward the case.
6. **`desk.samavani`** and **`dr.venkataraman`**: accept a case, offer times, write an assessment, prepare a quotation.
7. **`admin`**: approve the package and the certificate that are waiting, look at the analytics and find your own steps in the audit trail.

## Tests

```bash
cd backend && ./mvnw verify                                  # brings its own PostgreSQL and Redis
cd frontend && npm run lint && npx next typegen && npm run typecheck && npm test
cd ai-service && pip install -r requirements-dev.txt && ruff check . && python -m pytest
```

The browser tests need the running platform with demo data and without limits, because all requests come from one address:

```bash
RATE_LIMIT_ENABLED=false docker compose up --build --detach --wait
cd frontend && npx playwright install chromium && npx playwright test
```

They open every page of every role, follow all links, check accessibility and four screen sizes, and play a new patient
from the registration to the hospital. `E2E_URL` names another address, `E2E_BROWSER=msedge` or `chrome` uses an installed
browser. `node scripts/load-test.mjs` measures the speed.

When a request or an answer of the API changes, run `npm run types` in `frontend`. It writes `types/api.ts` from the Java records, and CI
compares both.

## Language model

The AI service works with fixed rules until you switch on a language model. It uses Claude (`claude-opus-5-6`, change it with `AI_MODEL`):

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

* On your computer: start the AI service with `AI_LLM_ENABLED=true`.
* With Docker, on servers and in CI: set `AI_LLM_ENABLED=true` and `ANTHROPIC_API_KEY` in `.env` or `.env.production`, on a server also `AI_OFFLINE=false`.

Text of patients is only sent when `AI_LLM_PATIENT_DATA=true` **and** the patient agreed. Read
[7.3 in the security document](docs/07-security-and-privacy.md) first: you need a contract, and Claude Opus 5.6 keeps data for 30 days.
When the model refuses an answer, a fallback on the side of the provider may answer with another Claude model.

## Production

[docs/08-operations.md](docs/08-operations.md) leads through installation, updates, backups, monitoring and the checklist before the
first real patient. In short:

```bash
bash scripts/new-production-env.sh carevoyage.example.com   # random secrets, then fill in the rest
docker compose --env-file .env.production up --detach --build --wait
```

The backend refuses to start in production with development secrets, demo data, the test gateway, local files, without the
malware scanner or without a second factor for staff.

## Documents

| | |
| --- | --- |
| [01 Architecture](docs/01-architecture.md) | Containers, decisions, flows, environments |
| [02 Database](docs/02-er-diagram.md) | ER diagrams, rules in the database, retention |
| [03 Modules](docs/03-modules.md) | Backend, website, AI service |
| [04 Roles and permissions](docs/04-roles-and-permissions.md) | Who may do what |
| [05 API](docs/05-api.md) | All addresses |
| [06 Roadmap](docs/06-roadmap.md) | Phases, and the work that needs people |
| [07 Security and privacy](docs/07-security-and-privacy.md) | Measures, rights of patients, compliance review |
| [08 Operations](docs/08-operations.md) | Go-live, updates, backups, monitoring, load test |

```
backend/      Spring Boot application, one package per module
frontend/     Next.js website and dashboards
ai-service/   OCR, assistant, drafts
deploy/       proxy, database users, backups, monitoring
scripts/      database without Docker, backup, restore, deployment, load test, checks
docs/         the documents above
```

## Limits you should know

* CareVoyage organises journeys. No part of it diagnoses, recommends a treatment or decides who may be treated.
* Flights, hotels and rides are booked by people and entered by hand. The data model has room for booking services later.
* The dashboards of the staff are in English. Website and patient area are in English, German, French and Arabic, and native speakers should read the translations.
* Razorpay, WhatsApp, Jitsi, S3 and the language model were tested against stand-ins, because they need your accounts.
