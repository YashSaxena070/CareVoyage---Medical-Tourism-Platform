# 4. Roles and permissions

One account has one role. The matrix below is what the migration installs, and also the most that a role can ever have:
a `SUPER_ADMIN` can switch single permissions off and on again without a deployment, but never give a role a permission from
another column. Administrators cannot take the permissions for accounts, settings and the audit trail away from themselves.

| Permission | PATIENT | HOSPITAL_ADMIN | DOCTOR | AGENCY_COORDINATOR | TRAVEL_PARTNER | SUPER_ADMIN |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `patient.self` own profile, documents, consent, inquiries, bookings | ● | | | | | |
| `patient.read` patient records | | | | ● assigned | | ● |
| `patient.assign` assign or change coordinator | | | | | | ● |
| `verification.review` identity, accept or send back documents | | | | ● | | ● |
| `inquiry.triage` check documents, propose hospitals, forward | | | | ● assigned | | ● |
| `inquiry.hospital` accept or decline forwarded cases, admission, start of treatment, discharge | | ● own hospital | | | | |
| `inquiry.clinical` read authorized cases | | | ● own cases | | | |
| `hospital.manage` hospital profile, packages, accreditations | | ● own hospital | | | | ● |
| `hospital.approve` approve or suspend hospitals and accreditations | | | | | | ● |
| `doctor.manage` doctor profiles of the hospital | | ● own hospital | | | | ● |
| `doctor.approve` approve or suspend doctors | | | | | | ● |
| `consultation.propose` publish availability, propose slots | | ● own hospital | ● own | | | |
| `consultation.conduct` run a consultation, write an assessment | | | ● own | | | |
| `quotation.write` create and send quotations | | ● own hospital | | | | ● |
| `quotation.confirm` clinical confirmation of a quotation | | | ● own | | | |
| `followup.manage` follow-up instructions | | | ● own | ● assigned | | ● |
| `task.manage` tasks, notes, calls, journey | | | | ● | | ● |
| `message.agency` message patients | | | | ● assigned | | ● |
| `lead.manage` website enquiries | | | | ● | | ● |
| `travel.manage` itineraries, bookings, hotel search | | | | ● assigned | | ● |
| `travel.fulfil` update assigned bookings, drivers | | | | | ● own bookings | |
| `invoice.manage` create invoices, record offline payments | | | | ● assigned | | ● |
| `refund.approve` approve refunds | | | | | | ● |
| `treatment.manage` catalogue and benchmarks | | | | | | ● |
| `user.manage` accounts, roles, permissions | | | | | | ● |
| `settings.manage` settings, exchange rates, integrations | | | | | | ● |
| `analytics.read` reporting | | | | | | ● |
| `audit.read` audit trail | | | | | | ● |
| `review.moderate` patient stories | | | | | | ● |
| `ai.assist` administrative AI tools | | | | ● assigned | | ● |

## Three checks

1. **Address**: `/admin/**`, `/hospital/**` and so on belong to one role (`SecurityConfig`). Administrators may also use `/agency/**`.
2. **Action**: every method names its permission (`@PreAuthorize`).
3. **Record**: the service asks `AccessPolicy` or only searches among the records of the caller.

`AccessControlIT` walks through every address of the API: without a sign-in only the public ones answer, every role is refused
outside its area, and every protected method names its permission. A new address cannot be forgotten.

## Who moves a journey

Most steps follow by themselves from what happened: the identity was confirmed, a hospital took the case, a quotation was sent, an
invoice was paid. Each change is written to `journey_history` with the step before, the person (or the platform) and the reason.

| Step | Set by |
| --- | --- |
| Registration | the platform, when the email address is confirmed the journey moves on |
| Identity check, medical documents, document review, hospital review, quotation, decision, payment, travel planning, arrival, follow-up, completed | the platform, or the agency by hand with a reason |
| Consultation, admission, treatment, discharge | only the doctor and the hospital, by booking, admitting, starting and discharging |

The agency cannot jump over a clinical step that has not happened, and cannot end a hospital stay. It can put a journey on hold or
cancel it. Patients see their journey and change nothing. A reason is only shown to the agency.

## Resource rules enforced in the service layer

* **Patient** sees only records whose `patient_id` is their own.
* **Coordinator** sees a patient only while an active `patient_assignments` row links them. The verification queue is the exception: any verifier may open a case that is `PENDING` or `UNDER_REVIEW`.
* **Hospital admin** sees an inquiry only after it was forwarded to their hospital. Medical documents also need an **active, unrevoked consent** for that hospital, and must have been accepted by the agency. Identity documents are never visible to a hospital.
* **Doctor** needs the same consent, and must belong to the hospital the case was forwarded to and be the doctor assigned to it.
* **Travel partner** sees only bookings assigned to them, with name, contact number, times and places. No route returns an inquiry, document, diagnosis or quotation to this role.
* **Super admin** can see everything, and every read of a medical document is written to the audit trail like anyone else's.

Changing these permissions, creating staff and approving providers are all audited.
