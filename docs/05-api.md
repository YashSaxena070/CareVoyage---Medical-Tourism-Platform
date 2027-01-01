# 5. REST API

* Base path `/api/v1`, JSON, UTC timestamps in ISO-8601, amounts in INR in fields ending with `Inr`.
* Live reference with all fields: `/swagger-ui.html` and `/v3/api-docs` (closed in production by default).
* Authentication: `Authorization: Bearer <access token>` (10 minutes). The refresh token travels only in the httpOnly cookie `cv_refresh`, scoped to `/api/v1/auth`.
* `/auth/refresh` and `/auth/logout` use that cookie, so they need the header `X-CSRF-Token` with the value of the cookie `cv_csrf`.
* Lists take `page` (from 0) and `size` (at most 100) and return `{ items, page, size, totalItems, totalPages }`. Most accept `q` and `status`.
* `…/x` in a table stands for the address before it with another last part.
* Errors are `application/problem+json` (RFC 9457) with a stable `code`, and `fieldErrors` for validation:

```json
{ "title": "Validation failed", "status": 400, "code": "VALIDATION_FAILED",
  "detail": "Check the highlighted fields.", "fieldErrors": { "email": "must be a well-formed email address" },
  "traceId": "4f1c0f6a" }
```

| Status | Meaning |
| --- | --- |
| 401 | Not signed in, or the session ended (`SESSION_REVOKED` after a stolen refresh token was used) |
| 403 | The role, the permission, the assignment or the consent for this record is missing, or the account is not ready (`EMAIL_NOT_VERIFIED`, `ACCOUNT_INACTIVE`) |
| 404 | The record does not exist. Patients, hospitals and partners get the same answer for records of others |
| 409 | The record is in another state than the action needs, for example `IDENTITY_NOT_VERIFIED`, `DOCUMENTS_NOT_REVIEWED` or `SLOT_UNAVAILABLE` |
| 423 | Too many wrong passwords or codes, locked for 15 minutes |
| 429 | Too many requests, see `Retry-After` |
| 502 | Another service does not answer, for example `MAP_SERVICE_UNAVAILABLE` |

## Public (no sign-in)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/public/context` | Detected country, currency, language |
| GET | `/public/countries`, `/public/currencies` | Supported countries; rates with provider and time |
| GET | `/public/specialties` | The twelve treatment categories |
| GET | `/public/treatments`, `/public/treatments/{slug}` | Full-text search and details |
| GET | `/public/compare` | Cost comparison for `treatment`, `country`, `currency`, optionally one `hospital` and the number of `companions` |
| GET | `/public/hospitals`, `/public/hospitals/{slug}`, `/public/hospital-cities` | Verified hospitals only |
| GET | `/public/hospital-images/{id}` | Photos of verified hospitals |
| GET | `/public/doctors`, `/public/doctors/{slug}` | Verified doctors only |
| GET | `/public/reviews`, `/public/faqs`, `/public/agency` | Stories, questions and answers, contact details |
| GET | `/public/version` | Changes with every change of public content. The website keeps its copies only as long as it stays the same |
| POST | `/public/leads` | Contact form and request for a consultation |

## Sign-in and account

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/verify-email`, `/auth/resend-code` | Registration of patients with a 6-digit code by email |
| POST | `/auth/login` | Returns tokens, `MFA_REQUIRED` or `MFA_SETUP_REQUIRED` with a short-lived challenge |
| POST | `/auth/mfa/verify`, `/auth/mfa/setup`, `/auth/mfa/enable`, `/auth/mfa/disable` | Second factor (TOTP), eight recovery codes |
| POST | `/auth/refresh`, `/auth/logout`, `/auth/logout-all` | New token with rotation, end of sessions |
| GET, DELETE | `/auth/sessions`, `/auth/sessions/{id}` | Devices that are signed in |
| POST | `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password` | Passwords. The reset also accepts the invitation of a staff member |
| GET | `/auth/me` | Own account with permissions |

## Patient

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/patient/dashboard`, `/patient/journey`, `/patient/coordinator` | Case number and all 16 steps of the journey with their dates, next steps, contact person |
| GET, PUT | `/patient/profile` | Own profile. Changed identity fields need a new check |
| GET, POST | `/patient/verification`, `/patient/verification/submit` | State, reason, missing documents |
| GET, POST, DELETE | `/patient/documents`, `/patient/documents/{id}` | List with the result of the check, upload (multipart), delete |
| POST | `/patient/documents/{id}/replacement` | Better version of a document that was sent back (multipart). It takes the place of the old one in all inquiries |
| GET, POST | `/patient/consents`, `/patient/consents/{id}/revoke` | Give and withdraw consent |
| GET, POST | `/patient/inquiries`, `/patient/inquiries/{id}` | Requests for a treatment |
| POST | `/patient/inquiries/{id}/documents`, `…/consent`, `…/cancel` | Add documents, allow the suggested hospitals, end it |
| GET, POST | `/patient/consultations`, `/patient/consultations/{id}/select-slot`, `…/other-times` | Choose a time, or ask for others, also after it was booked |
| GET, POST | `/patient/quotations`, `/patient/quotations/compare`, `/patient/quotations/{id}/accept`, `…/decline` | Compare and decide |
| GET, POST | `/patient/travel`, `/patient/travel/requests`, `/patient/travel/requests/{kind}/{id}/cancel` | Itinerary, ask for a service |
| GET | `/patient/accommodations` | Places to stay near the hospital |
| GET | `/patient/payment-options` | Currencies that can be paid now, each with its gateways |
| GET, POST | `/patient/invoices`, `/patient/invoices/{id}/pay`, `/patient/payments`, `/patient/payments/{id}/confirm`, `…/refresh` | Bills, start and finish a payment, see below |
| POST | `/patient/payments/{id}/sandbox` | Plays the gateway. Only without a real one |
| GET, POST | `/patient/follow-ups`, `/patient/follow-ups/{id}/respond` | Questions about the recovery |
| GET, POST | `/patient/messages` | Conversation with the coordinator |
| GET, POST | `/patient/reviews` | Rate the journey, with consent to publish |
| GET, POST | `/patient/data-export`, `/patient/data-requests`, `/patient/deletion-request` | Data rights |

**Paying.** `POST /patient/invoices/{id}/pay` takes `{ currency, provider? }` and the header `Idempotency-Key` (8 to 80 letters, digits or
hyphens, new for each attempt). The same key returns the same payment, another request with a used key gets `IDEMPOTENCY_KEY_REUSED`.
With Razorpay the browser opens the checkout with `orderId` and `publicKey`, and `…/confirm` checks the signature on the server. With Stripe the browser
goes to `checkoutUrl` and comes back to the invoice, where `…/refresh` asks Stripe for the result. In both cases the webhook alone is
enough, and nothing that the browser says is believed. `CURRENCY_NOT_AVAILABLE` means that no connected gateway takes this currency.

## Shared, checked for each record

| Method | Path | Who |
| --- | --- | --- |
| GET | `/documents/{id}/download-url` | Owner, or staff with an assignment or consent. Returns an address that works for 120 seconds |
| GET | `/files/{token}` | Serves such an address when files are stored locally (development) |
| POST | `/consultations/{id}/join`, `…/cancel` | Participants. The meeting link is released 15 minutes before the start |
| GET | `/quotations/{id}`, `/quotations/{id}/pdf` | Patient, issuing hospital, confirming doctor, agency |
| GET | `/invoices/{id}`, `/invoices/{id}/pdf` | Patient, agency |
| GET, POST | `/notifications`, `/notifications/{id}/read`, `/notifications/read-all` | Own |
| GET, PUT | `/notifications/email-choices` | Own topics without email. Codes and security messages always arrive |

## Hospital

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/hospital/dashboard`, `/hospital/consultations` | Numbers and appointments |
| GET, PUT, POST | `/hospital/profile`, `/hospital/profile/submit` | Own profile, send it for approval |
| GET, POST, DELETE | `/hospital/images`, `/hospital/images/{id}` | Photos |
| GET, POST, DELETE | `/hospital/accreditations`, `/hospital/accreditations/{id}` | Certificates with proof |
| GET, POST, PUT, DELETE | `/hospital/packages`, `/hospital/packages/{id}` | Price ranges, visible after approval |
| GET, POST, PUT | `/hospital/doctors`, `/hospital/doctors/{id}`, `/hospital/doctors/{id}/submit` | Doctors of the hospital |
| GET, POST, DELETE | `/hospital/doctors/{doctorId}/slots`, `/hospital/doctors/{doctorId}/slots/{slotId}` | Free times of a doctor |
| GET | `/hospital/inquiries`, `/hospital/inquiries/{caseId}` | Forwarded cases, records only with consent |
| POST | `/hospital/inquiries/{caseId}/accept`, `…/decline`, `…/propose-consultation`, `…/admit`, `…/start-treatment`, `…/discharge`, `…/documents` | Work on a case |
| POST | `/hospital/consultations/{id}/reschedule` | Move a booked consultation to another free time, with a reason |
| GET, POST, PUT, DELETE | `/hospital/quotations`, `/hospital/quotations/{id}` | Quotations, delete a draft |
| POST | `/hospital/quotations/{id}/send`, `…/confirm`, `…/withdraw` | Send, confirm the prices, withdraw |
| PUT | `/hospital/quotations/{id}/validity` | Change the last day of a quotation that waits for the patient |

## Doctor

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/doctor/dashboard`, `/doctor/cases`, `/doctor/cases/{caseId}`, `/doctor/consultations` | Own cases |
| POST | `/doctor/cases/{caseId}/propose-consultation`, `…/follow-ups` | Offer times, plan a follow-up |
| GET, POST, DELETE | `/doctor/slots`, `/doctor/slots/{slotId}` | Free times |
| POST | `/doctor/consultations/{id}/start`, `…/complete`, `…/no-show`, `…/reschedule`, `…/assessment` | Run or move a consultation, write the assessment |
| GET, POST | `/doctor/quotations`, `/doctor/quotations/{id}/confirm` | Medical confirmation of a quotation |
| GET, POST | `/doctor/follow-ups`, `/doctor/follow-ups/{id}/complete` | Recovery |

## Agency (coordinator and administrator)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/agency/dashboard`, `/agency/team`, `/agency/consultations`, `/agency/travel` | Overviews |
| GET, PUT | `/agency/availability` | Whether new patients are assigned to me |
| GET | `/agency/patients`, `/agency/patients/{id}`, `/agency/patients/{id}/activity` | Patients (filter `stage`, `status`, search with the case number), what happened |
| GET, PUT | `/agency/patients/{id}/journey` | Steps with their history, move a journey or put it on hold, always with a reason |
| GET, POST | `/agency/patients/{id}/communications` | Messages that were sent, and notes about calls and visits |
| GET, POST | `/agency/patients/{id}/notes`, `…/messages`, `/agency/conversations` | Internal notes and messages |
| GET, POST | `/agency/patients/{patientId}/documents`, `…/consultations`, `…/follow-ups` | Records of a patient |
| POST | `/agency/documents/{id}/review` | Accept a document, or send it back with a reason |
| GET, PUT | `/agency/patients/{patientId}/itinerary` | Travel plan with all places for the map |
| POST, PUT | `/agency/patients/{patientId}/bookings`, `/agency/patients/{patientId}/bookings/{id}` | Flight, visa, SIM card, translator, sightseeing |
| POST, PUT | `/agency/patients/{patientId}/transport`, `/agency/patients/{patientId}/transport/{id}` | Rides |
| POST, PUT | `/agency/patients/{patientId}/stays`, `/agency/patients/{patientId}/stays/{id}` | Hotel and apartment |
| GET, POST | `/agency/verifications`, `/agency/verifications/{id}`, `/agency/verifications/{id}/start`, `…/approve`, `…/reject`, `…/request-resubmission` | Identity checks |
| GET, POST | `/agency/inquiries`, `/agency/inquiries/{id}`, `/agency/inquiries/{id}/request-documents`, `…/propose-hospitals`, `…/forward`, `…/close` | Prepare a case and forward it |
| GET, POST, PUT | `/agency/tasks`, `/agency/tasks/{id}`, `/agency/tasks/{id}/status`, `…/escalate` | Tasks, hand an urgent one to the administrators |
| GET, POST | `/agency/follow-ups`, `/agency/follow-ups/{id}/complete` | Recovery |
| GET | `/agency/quotations`, `/agency/quotations/compare` | Read only |
| GET, PUT | `/agency/leads`, `/agency/leads/{id}` | Enquiries from the website |
| GET, POST, PUT | `/agency/accommodations`, `/agency/accommodations/{id}`, `/agency/travel-partners` | Places to stay, partners |
| GET | `/agency/hospitals/{id}/nearby-hotels` | Hotels within 3 km from OpenStreetMap, without prices |
| GET, POST, PUT | `/agency/invoices`, `/agency/invoices/{id}`, `/agency/invoices/{id}/issue`, `…/record-payment`, `…/void` | Bills |
| GET, POST | `/agency/payments`, `/agency/payments/{id}/trail`, `/agency/refunds` | Payments, everything that happened to one, ask for a refund |

## Travel partner

| Method | Path | Purpose |
| --- | --- | --- |
| GET, PUT | `/travel-partner/bookings`, `/travel-partner/bookings/{kind}/{id}/status` | Own bookings, without any medical data |
| PUT | `/travel-partner/transport/{id}/driver` | Driver and vehicle |

## Administration

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/dashboard`, `/admin/analytics` | Overview, reports by date, country, treatment, hospital |
| GET, POST, PUT | `/admin/hospitals`, `/admin/hospitals/{id}`, `/admin/hospitals/{hospitalId}/doctors` | Hospitals and their doctors |
| POST | `/admin/hospitals/{id}/submit`, `…/approve`, `…/reject`, `…/suspend` | Approval |
| GET | `/admin/hospital-images/{id}` | Photos before the approval |
| GET, POST | `/admin/accreditations`, `/admin/accreditations/{id}/verify`, `…/reject` | Certificates |
| POST, PUT, DELETE | `/admin/hospitals/{id}/packages`, `/admin/hospitals/{id}/packages/{packageId}` | Packages in the name of a hospital |
| GET, POST | `/admin/packages`, `/admin/packages/{id}/approve`, `…/reject` | Approval of packages |
| GET, POST, PUT | `/admin/doctors`, `/admin/doctors/{id}`, `/admin/doctors/{id}/submit`, `…/approve`, `…/reject`, `…/suspend` | Doctors |
| GET, POST, PUT | `/admin/treatments`, `/admin/treatments/{slug}`, `/admin/treatments/{id}` | Catalogue |
| GET, POST | `/admin/benchmarks`, `/admin/exchange-rates/refresh` | Market prices in India and abroad with source and date, exchange rates |
| GET, PUT | `/admin/travel-costs`, `/admin/travel-costs/{country}` | Flight, visa and room prices for each country, with source and date |
| GET, POST, PUT, DELETE | `/admin/quotations`, `/admin/quotations/{id}`, `/admin/quotations/{id}/send`, `…/confirm`, `…/withdraw`, `…/validity` | Quotations in the name of a hospital |
| GET, POST, PUT | `/admin/users`, `/admin/users/{id}/status`, `/admin/users/{id}/reset-mfa` | Accounts, invitations |
| GET, PUT | `/admin/roles`, `/admin/roles/{code}/permissions` | Permissions of each role |
| GET, PUT, POST | `/admin/coordinators`, `/admin/coordinators/{id}`, `/admin/patients/{id}/assign` | Workload, languages, assignment |
| GET, POST | `/admin/refunds/{id}/approve`, `…/reject`, `/admin/webhook-events` | Second person for refunds, messages of the gateways |
| GET, POST | `/admin/payment-gateways`, `/admin/payment-gateways/{provider}/check` | Which gateways take payments, ask one whether the keys work |
| GET, POST | `/admin/reviews`, `/admin/reviews/{id}/moderate` | Patient stories |
| GET, POST | `/admin/data-requests`, `/admin/data-requests/{id}/decide` | Requests for deletion |
| GET | `/admin/audit-logs`, `/admin/notification-deliveries`, `/admin/integrations` | Audit trail, sent messages, state of the integrations |
| POST | `/admin/notification-deliveries/{id}/send-again` | Try a message once more that could not be delivered |
| GET, PUT | `/admin/settings`, `/admin/settings/{key}` | Agency address, fees, retention, planned days of each step, currencies of the gateways |

## AI

| Method | Path | Who |
| --- | --- | --- |
| POST | `/ai/assistant`, `/ai/hospital-discovery`, `/ai/cost-explainer` | Everybody, 20 requests a minute |
| POST, GET | `/ai/documents/{id}/extract`, `…/extraction` | Agency, needs the consent of the patient. Never for identity documents |
| GET | `/ai/patients/{id}/missing-documents` | Agency and the patient |
| POST | `/ai/message-draft` | Agency. A person reads and sends it |

## Webhooks and development

| Method | Path | Protection |
| --- | --- | --- |
| POST | `/webhooks/payments/razorpay`, `/webhooks/payments/stripe` | HMAC signature over the raw body, Stripe also at most five minutes old, each event ID counts once |
| GET, POST | `/webhooks/whatsapp` | Verify token, HMAC signature |
| GET | `/dev/outbox` | Shows the emails when no mail server is used. Exists only in the profiles `dev` and `test` |
