# CareVoyage

A platform for an Indian medical facilitation agency. Patients from abroad compare treatment costs at home and in India,
send their records to partner hospitals with their consent, talk to doctors by video, receive quotations, and plan the whole
journey with a personal coordinator: visa, flights, hotel, rides, payment and follow-up.

| Part | Built with |
| --- | --- |
| Website and six dashboards | Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Recharts, Leaflet, WebGL 2 for the 3D models |
| Backend | Java 21, Spring Boot 4.1, Spring Security, Spring Data JPA, Flyway, OpenAPI |
| Data | PostgreSQL 18, Redis 8, private S3-compatible storage |
| AI service | Python 3.13, FastAPI, Tesseract OCR, optional language model (Claude, or an open model at Groq) |
| Services | Razorpay, Stripe, Resend or SMTP, Jitsi, OpenStreetMap, exchange rates without a key. All of them are optional during development |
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
described at <http://localhost:8080/swagger-ui.html>. The backend and the AI service read the same `.env` file as Docker.

The health page of the backend uses port 8081, like the bundler of React Native. If that one is running, add `MANAGEMENT_PORT=8082` to
`.env`.

`npm run dev` builds each page when you open it for the first time. The finished website is faster: `npm run build && npm start`.

The AI service is optional. Without it the assistant says that it is not available, and everything else works:

```bash
cd ai-service && python -m venv .venv && . .venv/bin/activate   # Windows: . .venv/Scripts/activate
pip install -r requirements.txt && uvicorn app.main:app --port 8000
```

Reading scans also needs [Tesseract](https://tesseract-ocr.github.io/tessdoc/Installation.html).

## Demo accounts

All addresses end with `@carevoyage.example`. They share one password: `DEMO_PASSWORD` in your `.env`, or without it the one in
[application-dev.yml](backend/src/main/resources/application-dev.yml) (`carevoyage.demo.password`). When you change it, all demo
accounts have the new password after the next start of the backend.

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

1. **Visitor**: open the website and choose a specialty, for example cardiology. Turn the heart, touch the places on it and see the treatment, the usual price and the doctors that belong to it. Then choose your country at the top and compare the costs. Market prices, hospital estimates and the source of each number are kept apart. Try `/de`, `/fr` and `/ar`.
2. **`daniel.whitford`**: compare two quotations side by side, look at the provisional one, open the PDF.
3. **`claire.dubois`**: travel plan, then pay an invoice with the test gateway.
4. **`coordinator`**: identity check of Jonas Keller. Start it, open the passport, confirm it. Open his record, accept his documents or send one back, look at his journey with its case number. Then suggest hospitals for his inquiry.
5. **`jonas.keller`**: allow the hospital to see the records. Only now can the coordinator forward the case.
6. **`desk.samavani`** and **`dr.venkataraman`**: accept a case, offer times, write an assessment, prepare a quotation.
7. **`admin`**: approve the package and the certificate that are waiting, look at the analytics and find your own steps in the audit trail.

## Tests

```bash
cd backend && ./mvnw verify                                  # brings its own PostgreSQL and Redis
cd frontend && npm run lint && npx next typegen && npm run typecheck && npm test
cd ai-service && pip install -r requirements-dev.txt && ruff check . && python -m pytest
```

The browser tests need the running platform with demo data and without limits, because all requests come from one address. The
other two settings keep them away from Razorpay and the language model, whatever your `.env` says:

```bash
RATE_LIMIT_ENABLED=false PAYMENT_PROVIDER=sandbox AI_LLM_ENABLED=false docker compose up --build --detach --wait
cd frontend && npx playwright install chromium && npx playwright test
```

They open every page of every role, follow all links, check accessibility and four screen sizes, play a new patient
from the registration to the hospital (`onboarding.spec.ts`), and try the daily work: moving a consultation, putting a journey on hold, a
flight with its ticket, hotels from the map, an urgent task, the gateways (`care.spec.ts`). `E2E_URL` names another address, `E2E_BROWSER=msedge` or `chrome` uses an installed
browser. `node scripts/load-test.mjs` measures the speed.

`motion.spec.ts` tests the 3D view and the animations. All other browser tests ask for less motion, as some visitors do. Test machines
have no graphics card, so the website shows its still pictures there. One test makes the browser draw the 3D view all the same.

When a request or an answer of the API changes, run `npm run types` in `frontend`. It writes `types/api.ts` from the Java records, and CI
compares both.

## Language model

The AI service works with fixed rules until you switch on a language model with `AI_LLM_ENABLED=true` and one of these keys, in `.env`
or on a server in `.env.production` (there also `AI_OFFLINE=false`):

| Key | Model (change it with `AI_MODEL`) |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude, `claude-opus-5-6`. On your own computer `ant auth login` works too ([ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)) |
| `GROQ_API_KEY` | An open model at Groq, `openai/gpt-oss-120b` |

With both keys `AI_LLM_PROVIDER` decides (`anthropic` or `groq`). The model answers questions of visitors. Names, contact details and
identity numbers that are recognised are removed first. Questions about symptoms, emergencies or the price of a treatment do not go
to the model: fixed answers lead to a doctor or to the comparison page. The rules also take over when the model is slow, refuses or
has reached the limit of your account.

Text of patients is only sent when `AI_LLM_PATIENT_DATA=true` **and** the patient agreed. Read
[7.3 in the security document](docs/07-security-and-privacy.md) first: you need a contract with the provider.

## Payments with Razorpay

The demo pays with a built-in test gateway. For the test mode of Razorpay set `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID` and
`RAZORPAY_KEY_SECRET` in `.env`. The key begins with `rzp_test_`, and no money moves. A live key is refused next to demo data.

* Try it as `claire.dubois`: open an invoice, choose Indian rupees, then Netbanking and "Success" on the page of the test bank.
* Cards from abroad and other currencies need "International payments", which you switch on in the settings of your Razorpay account.
* Razorpay cannot send messages to your own computer. The platform asks for the result itself, right after the payment and again every 15 minutes.

## Stripe, Resend and the other services

Every service is switched on with settings, and [8.10 in the operations document](docs/08-operations.md) explains each step for test and production.

| Service | Settings in `.env` | Without them |
| --- | --- | --- |
| Stripe, for currencies other than INR | `STRIPE_SECRET_KEY` (`sk_test_…`), `STRIPE_WEBHOOK_SECRET`, and the switch `payments.stripe_enabled` in the administration | Razorpay or the test gateway takes all payments |
| Resend, for real emails | `MAIL_ENABLED=true`, `RESEND_API_KEY`, `MAIL_FROM` | Emails are shown in the test mailbox |
| Your own Jitsi server | `VIDEO_BASE_URL`, `VIDEO_APP_ID`, `VIDEO_APP_SECRET` | The public server, rooms with secret names |
| Maps and hotels | none | They work at once with OpenStreetMap |

Patients can only pay in currencies that a connected gateway takes. Hospital charges are never collected here.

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
| [09 Demo server](docs/09-demo-server.md) | A closed demo with fictional data on a free server |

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
* The 3D models are drawings that code has made for this website. They explain where a treatment happens and are no medical pictures. A doctor should look at them and at their short texts before the first real patient does.
* Flights, hotels, rides and identity checks are the work of people, who enter the results by hand. Hospitals and doctors are added by hand too, there is no connection to the system of a hospital.
* The dashboards of the staff are in English. Website and patient area are in English, German, French and Arabic, and native speakers should read the translations.
* Razorpay was tested in its test mode, the language model with Groq, the maps with OpenStreetMap. Stripe, Resend, WhatsApp, Jitsi, S3 and Claude were tested against stand-ins, because they need your accounts. Try each one with its own test mode before you rely on it.
