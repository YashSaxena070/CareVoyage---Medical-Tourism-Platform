# 8. Operations

How to install, update, back up and watch the production server. All commands run in the folder of the project on the server.

## 8.1 What you need

| What | Notes |
| --- | --- |
| Server | Linux with Docker Engine and Compose 2.24 or newer, 4 processor cores, 16 GB memory (8 GB without monitoring), 80 GB **encrypted** disk. For patients in India and data from India choose a region in India |
| Domain | An A record, and an AAAA record if the server has IPv6. Ports 80 and 443 open, SSH only from your addresses |
| S3 bucket | Private, all public access blocked, versioning on, a rule that deletes old versions after 30 days (otherwise erased documents live on). An access key that may only read, write and delete objects of this bucket |
| Second S3 bucket | For copies of the backups: another region or provider, own access key without the right to delete, object lock for 30 days |
| Email | Resend with a verified domain, or an SMTP service. SPF, DKIM and DMARC for the domain, otherwise codes land in the spam folder. See 8.10 |
| Razorpay | Account with "International payments" switched on, otherwise cards from abroad and other currencies are refused. Ask Razorpay for a limit per payment that covers your largest invoice. Webhook `https://DOMAIN/api/v1/webhooks/payments/razorpay` with the events `payment.authorized`, `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`, and the value of `PAYMENT_WEBHOOK_SECRET` |
| Stripe (optional) | For payments from abroad next to Razorpay, see 8.10 |
| Video | Your own Jitsi server with JWT access ([handbook](https://jitsi.github.io/handbook/docs/devops-guide/devops-guide-docker/)). The public server is refused, and so is a server without `VIDEO_APP_ID` and `VIDEO_APP_SECRET` |
| Key pair for backups | Made on **another** computer, see 8.5 |
| Optional | WhatsApp Business with an approved template named `carevoyage_update` in English, a MaxMind database, an API key for Claude or Groq |

## 8.2 Before real patients come

- [ ] Legal, clinical and penetration review done ([07-security-and-privacy.md](07-security-and-privacy.md), 7.7)
- [ ] Privacy policy, terms and disclaimer replaced by the versions of your lawyer, `policy.version` set to the same date
- [ ] Agency name, address, tax number, email and phone set in the administration
- [ ] `docker compose --env-file .env.production config --quiet` reports nothing
- [ ] The CI of the released version is green
- [ ] A copy of `.env.production` is in a password manager. **Without `ENCRYPTION_KEY` the medical texts are lost, even with a backup**
- [ ] A backup was restored on another computer with the private key (8.5)
- [ ] `ALERT_EMAIL` received a test alert (8.6)
- [ ] Every member of staff has their own account and a second factor, no shared accounts
- [ ] One inquiry was played through with an invented patient: registration, identity check, documents, hospital, video call, quotation, payment of a small amount with each gateway, refund, travel plan
- [ ] Administration → payments → gateways: every connected gateway answers, its webhook has arrived
- [ ] Every price has a source and a date, every hospital and doctor was checked by a person

## 8.3 First installation

1. Get the files: clone the repository, or let the release workflow copy them to `/opt/carevoyage`.
2. Create the settings. Every secret gets a random value, and the script lists what is still empty:

   ```bash
   bash scripts/new-production-env.sh carevoyage.example.com
   nano .env.production
   ```

3. Start. The first start takes a few minutes, because the scanner loads its signatures:

   ```bash
   docker compose --env-file .env.production up --detach --build --wait
   ```

   With images from a registry set `IMAGE_PREFIX` and `IMAGE_TAG`, sign in with `docker login ghcr.io` and leave `--build` out.
   If a setting is not safe, the backend stops and lists all problems: `docker compose --env-file .env.production logs backend`.
4. The address in `BOOTSTRAP_ADMIN_EMAIL` gets an invitation that works for 48 hours. Later, "Forgot password" on the sign-in page sends a new one.
5. Fill the platform. A new database has countries, exchange rates, the 12 specialties and questions with answers, but **no** treatment, price, hospital or doctor. The first page of the administration lists what is still missing:

   1. Settings: agency data, fees, retention periods.
   2. Treatments with texts that a clinician approved.
   3. Price benchmarks with source, reliability and date. The comparison needs the price in India and the price in the country of the patient. Without the price in India it says that no price is known.
   4. Travel costs, in the second tab of the price benchmarks: flight, visa and a room for each country. Without them the website shows only the treatment and the agency fee, says so, and names no saving.
   5. Hospitals with certificates, then doctors with their registration, then packages. Approve each after checking it.
   6. Accounts for coordinators, hospitals, doctors and travel partners. Everybody gets an invitation by email.

   Until there are treatments and hospitals, keep the website closed to the public, for example with a rule in the firewall.

## 8.4 Updates

A tag starts `.github/workflows/release.yml`: all checks, four images, a search for known weaknesses, and publishing to the
registry. With `DEPLOY_ENABLED` it also installs the version after somebody approved it (settings are listed in the file).
By hand:

```bash
bash scripts/deploy.sh 1.2.0
```

The script makes a backup, starts the version, waits until everything is healthy and goes back to the version before if it
is not. Visitors see a short notice for about half a minute while the backend starts.

Migrations only go forward. A release must therefore still work with the tables of the next one: add a column in one
release, and remove the old one in a later release.

## 8.5 Backups

### Keys

On your own computer, never on the server. Choose a long passphrase and keep it in the password manager:

```bash
gpg --quick-generate-key "CareVoyage backup" default default never
gpg --armor --export "CareVoyage backup" > backup-public-key.asc
gpg --armor --export-secret-keys "CareVoyage backup" > carevoyage-private.asc
```

`backup-public-key.asc` goes into the folder on the server. The private key goes into the password manager and into a safe.
Somebody who breaks into the server can then neither read nor quietly change old backups.

### What happens

Every night at 01:30 UTC the service `backup` writes one encrypted file and keeps 30 days (`BACKUP_TIME`, `BACKUP_KEEP_DAYS`).
With `BACKUP_REMOTE` it also copies it to the second bucket. Documents are not in it: they are in S3 and protected by its
versioning. At any time:

```bash
docker compose --env-file .env.production exec backup backup.sh
docker compose --env-file .env.production exec backup ls -l /backups
```

### Check a backup (once a month)

On a computer with PostgreSQL 18 and the private key. This restores into a temporary database, shows what is inside and removes it:

```bash
PGHOST=localhost PGUSER=postgres BACKUP_PRIVATE_KEY=carevoyage-private.asc bash scripts/restore.sh --check carevoyage-20270101T013000Z.dump.gpg
```

### Restore on a new server

1. Install as in 8.3, but with the **old** `.env.production`, and start only the database. It creates the users and an empty database:

   ```bash
   docker compose --env-file .env.production up --detach --wait postgres
   ```

2. Copy the backup and the private key into a new folder `restore` on the server. The container reads them as another user,
   so run `chmod 755 restore && chmod 644 restore/*`. The key itself still needs its passphrase. Then restore:

   ```bash
   docker compose --env-file .env.production run --rm --no-deps \
     --volume "$PWD/restore:/restore:ro" --env PGUSER=postgres --env PGPASSWORD="$(sed -n 's/^DATABASE_ADMIN_PASSWORD=//p' .env.production)" \
     --env BACKUP_PRIVATE_KEY=/restore/carevoyage-private.asc --env BACKUP_KEY_PASSPHRASE \
     backup restore.sh /restore/carevoyage-20270101T013000Z.dump.gpg carevoyage
   ```

   Set `BACKUP_KEY_PASSPHRASE` before with `read -rs BACKUP_KEY_PASSPHRASE && export BACKUP_KEY_PASSPHRASE`.
3. Delete the private key from the server (`shred -u restore/carevoyage-private.asc`) and start everything.
4. Repeat the deletions that patients asked for since the backup ([07-security-and-privacy.md](07-security-and-privacy.md), 7.4).

On the same server, stop `proxy`, `backend` and `frontend` first and rename the damaged database, so that nothing is lost:
`ALTER DATABASE carevoyage RENAME TO carevoyage_damaged; CREATE DATABASE carevoyage OWNER carevoyage_owner;`. The script never
writes into a database that contains tables.

**Targets**: at most 24 hours of data can be lost, and the platform is back within about two hours. If that is too much, use a
managed PostgreSQL with point-in-time recovery.

### Managed database

Leave `COMPOSE_PROFILES` empty and set `DATABASE_URL` and `REDIS_URL`. Create the database and the users with
`deploy/postgres/init.sh`, which shows the rights each one needs. The provider then makes the backups. Test its restore as well.

## 8.6 Monitoring

`COMPOSE_FILE` in `.env.production` adds Prometheus, Alertmanager and Grafana. They are not reachable from the internet. Open
Grafana through SSH, user `admin`, password `GRAFANA_PASSWORD`:

```bash
ssh -L 3001:127.0.0.1:3001 you@server
```

Then <http://localhost:3001> shows the dashboard "CareVoyage": requests, errors, speed, memory, queues, jobs, backups and the
server. Test the way of an alert to your mailbox once by stopping a service for five minutes:
`docker compose --env-file .env.production stop ai`.

Also use a free external service that opens the website every minute, because a server that is down cannot send an email.

| Alert | What it means and what to do first |
| --- | --- |
| WebsiteUnreachable | Visitors get no answer. `docker compose ps`, then the logs of `proxy`, `frontend`, `backend` |
| ServiceUnhealthy | One container does not answer. Look at its log and restart it. While `clamav` is away nobody can upload |
| FiguresMissing | Monitoring is blind for a part. Is the container running? |
| CertificateEndsSoon | The certificate was not renewed. Is port 80 open, does the domain still point here? Log of `proxy` |
| ManyServerErrors | Search the log of the backend for `ERROR`. The `traceId` that a visitor sees is in the log line. After an update, go back |
| SlowAnswers | Which address is slow? Grafana shows it. Then the slow queries of PostgreSQL |
| DatabaseConnectionsUsedUp | Requests wait for the database. Look for long queries: `SELECT * FROM pg_stat_activity WHERE state <> 'idle'` |
| BackendMemoryLow, ServerMemoryLow | Raise the limits in `compose.prod.yaml` or the size of the server |
| MessagesNotSent, MessagesFailed | Is the email service working, are key or password right? Administration → settings shows the reason of each message and sends it again |
| PaymentWebhookFailed | Administration → payments shows the message of the gateway. Compare it with the dashboard of Razorpay or Stripe |
| PaymentsNotReconciled | Payments without a final state for a day. Look them up in the dashboard of the gateway |
| IdentityChecksWaiting | Patients wait for more than two days. An administrator distributes the work |
| ScheduledJobFailed | The name of the job is in the message, the reason in the log |
| ManyFailedLogins, ManyRequestsRefused, ManyForbiddenRequests | Possibly an attack. The log of `proxy` shows the addresses. Block them in the firewall or the CDN |
| BackupMissing | Run a backup by hand and read its output. Do not wait until the next night |
| DiskAlmostFull | `docker system df`. Old images: `docker image prune -a`. Never delete volumes |

Logs are kept by Docker in rotated files, the backend writes one JSON object per line. They contain no medical text and no
names, but addresses of visitors, so delete copies after 30 days.

## 8.7 Load test

```bash
node scripts/load-test.mjs --url http://localhost:3000 --visitors 100 --seconds 30
```

Only against a system with demo data and `RATE_LIMIT_ENABLED=false`. CI runs a short version with every change.

Measured on 23 December 2026 on one laptop (12 threads, 16 GB), with everything including the test program on it and **one**
website process:

| 100 visitors at the same time, 20 of them signed in | |
| --- | --- |
| Requests | 5,696 in 35 seconds, 163 per second, none failed |
| API | half of the answers within 35 ms, 95 % within 199 ms |
| Pages | half within 355 ms, 95 % within 1,347 ms |
| Sign-in | about 0.9 seconds when 20 people do it in the same second, because the password check is slow on purpose |

The backend had room left. Rendering pages used one full processor core, which is why production starts two website
containers. Raise `FRONTEND_REPLICAS` when pages get slow, and put a CDN in front of the website against sudden traffic and attacks.
The speed of that core decides: when the same laptop throttled itself below its nominal clock speed, 20 visitors still got 95 % of
the pages within 292 ms, but with 50 visitors it took 1,819 ms, and the test reported the missed limit.
Repeat the test on your own server before launch, the numbers of a laptop are only a hint.

## 8.8 Regular work

| When | What |
| --- | --- |
| Every day | Look at new alerts, waiting identity checks and refunds |
| Every week | Merge the updates that Dependabot suggests, if CI is green. Update the operating system |
| Every month | Check a backup (8.5). Look at the list of staff accounts and close the ones nobody needs |
| Every three months | Check prices, certificates and registrations whose date is older than 12 months |
| Every year | Penetration test, restore on an empty server, review of the texts, of the contracts and of the retention periods |

## 8.9 Behind a CDN

Set `TRUSTED_PROXIES` to the networks of the CDN. Otherwise all visitors share the address of the CDN and its limits.
`GEO_COUNTRY_HEADER` names the header with the country, for example `CF-IPCountry`. It is only trusted when it comes through the
CDN, so close ports 80 and 443 for everybody else. Do not cache `/api` and the dashboards.

## 8.10 Connect the services

Keys belong into `.env.production` (on your own computer into `.env`), never into Git or a chat. After a change restart the backend.
Administration → settings lists all integrations with their state, and administration → payments → gateways asks a gateway whether its
key works.

### Email with Resend

1. Create an account at Resend, add your domain and enter the DNS records that Resend shows (SPF, DKIM, and your own DMARC record). Wait until the domain is "verified".
2. Create an API key with the right "Sending access" for this domain only.
3. Set `RESEND_API_KEY` and `MAIL_FROM`, for example `MAIL_FROM=CareVoyage <care@your-domain>`. The key wins over SMTP.

To try it without a domain, use `MAIL_FROM=CareVoyage <onboarding@resend.dev>`. Resend then delivers only to the address of your account.
Invented addresses like those of the demo accounts are never handed to Resend. The free plan has a daily limit: enough
for tests, not for real operation.

### Razorpay

| | Test | Production |
| --- | --- | --- |
| Key | `rzp_test_…` | `rzp_live_…`, after Razorpay has activated the account |
| Settings | `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | the same |
| Webhook | Cannot reach your computer. The platform asks for the result itself | See 8.1, with `PAYMENT_WEBHOOK_SECRET` |

Without "International payments" on the account, write `INR` into the setting `payments.razorpay_currencies`. Then nobody is offered
a currency that the account refuses.

### Stripe

Payments in INR always stay with Razorpay. Stripe takes the currencies in the setting `payments.stripe_currencies`.

1. **Account.** Businesses in India cannot sign up on the website, they ask Stripe for an invitation. Stripe accepts registered businesses (no private persons), wants a purpose code for exports, and has a limit for each payment. Ask whether medical facilitation is accepted, and which currencies and which limit you get. Until then the switch stays off.
2. **Key.** Test mode: `STRIPE_SECRET_KEY=sk_test_…`. Production: better a restricted key (`rk_live_…`) that may write Checkout Sessions and refunds. The backend refuses live keys next to demo data, and does not start with a key but without `STRIPE_WEBHOOK_SECRET`.
3. **Webhook.** Address `https://DOMAIN/api/v1/webhooks/payments/stripe`, events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `refund.updated`, `refund.failed`. Its secret (`whsec_…`) is `STRIPE_WEBHOOK_SECRET`. On your own computer the [Stripe CLI](https://docs.stripe.com/stripe-cli) forwards the messages and shows a secret:

   ```bash
   stripe listen --forward-to localhost:3000/api/v1/webhooks/payments/stripe
   ```

4. **Switch.** Administration → payments → gateways → "Check the connection". Then set `payments.stripe_enabled` to `true` and `payments.stripe_currencies` to what Stripe approved. `payments.international_gateway` says which gateway is asked first.
5. **Try it** with an invented patient, a foreign currency and a [test card](https://docs.stripe.com/testing). Then a refund: ask for it as a coordinator, approve it as an administrator.

Hospital charges are never collected through a gateway. The platform refuses to start a payment for such an invoice, because the money
belongs to the hospital. Change this only with contracts and with the written consent of the payment provider.

### Video with Jitsi

Install Jitsi with JWT access (`ENABLE_AUTH=1`, `AUTH_TYPE=jwt`), and use its `JWT_APP_ID` and `JWT_APP_SECRET` as `VIDEO_APP_ID` and
`VIDEO_APP_SECRET`. Every participant gets a pass for one room and one appointment. Try to open the address of a room without
a pass: the server has to refuse it.

### Documents with your own MinIO

Any S3-compatible storage works: `S3_ENDPOINT` for the backend, `S3_PUBLIC_ENDPOINT` for the browser, `S3_PATH_STYLE=true`, a private bucket
with versioning and encryption, and an access key for this bucket only.

### Maps

No key is needed. The [rules for map pictures](https://operations.osmfoundation.org/policies/tiles/) of OpenStreetMap allow normal use by a small website and forbid heavy use. With
many visitors, get map pictures from another provider or your own server: the address is in `frontend/components/map/leaflet-map.tsx` and in the content
security policy in `frontend/proxy.ts`. The hotel search asks a public Overpass server and keeps each answer for a week. `OVERPASS_URL`
names another server. Hotels from the map have no price and no contract: somebody has to call them before they become a place to stay.

### Reading scans

The image of the AI service contains Tesseract with English, German, French and Arabic. Without Docker install it on the computer, otherwise
only the text layer of PDF files is read. The result is a reading aid for the member of staff who checks the document. It changes
nothing by itself, and it needs the consent of the patient.
