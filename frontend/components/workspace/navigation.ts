import type { Dictionary } from "@/i18n/en";
import { ROLE_NAMES } from "@/lib/roles";
import type { RoleCode } from "@/types/api";

export interface NavItem {
  href: string;
  label: string;
  /** Hidden when an administrator has taken this permission away. The backend refuses the requests in any case. */
  permission?: string;
}
export interface NavGroup {
  title?: string;
  items: NavItem[];
}

const AGENCY: NavItem[] = [
  { href: "/coordinator/patients", label: "Patients", permission: "patient.read" },
  { href: "/coordinator/verifications", label: "Identity checks", permission: "verification.review" },
  { href: "/coordinator/inquiries", label: "Inquiries", permission: "inquiry.triage" },
  { href: "/coordinator/consultations", label: "Consultations", permission: "inquiry.triage" },
  { href: "/coordinator/travel", label: "Travel", permission: "travel.manage" },
  { href: "/coordinator/invoices", label: "Invoices", permission: "invoice.manage" },
  { href: "/coordinator/follow-ups", label: "Follow-ups", permission: "followup.manage" },
];
const AGENCY_DAY: NavItem[] = [
  { href: "/coordinator/tasks", label: "Tasks and calls", permission: "task.manage" },
  { href: "/coordinator/messages", label: "Messages", permission: "message.agency" },
  { href: "/coordinator/leads", label: "Website enquiries", permission: "lead.manage" },
];

const STAFF: Record<Exclude<RoleCode, "PATIENT">, NavGroup[]> = {
  HOSPITAL_ADMIN: [
    {
      items: [
        { href: "/hospital", label: "Overview" },
        { href: "/hospital/cases", label: "Cases", permission: "inquiry.hospital" },
        { href: "/hospital/consultations", label: "Consultations", permission: "consultation.propose" },
        { href: "/hospital/quotations", label: "Quotations", permission: "quotation.write" },
      ],
    },
    {
      title: "Your hospital",
      items: [
        { href: "/hospital/doctors", label: "Doctors", permission: "doctor.manage" },
        { href: "/hospital/packages", label: "Packages", permission: "hospital.manage" },
        { href: "/hospital/profile", label: "Profile", permission: "hospital.manage" },
      ],
    },
  ],
  DOCTOR: [
    {
      items: [
        { href: "/doctor", label: "Overview" },
        { href: "/doctor/cases", label: "Cases", permission: "inquiry.clinical" },
        { href: "/doctor/consultations", label: "Consultations", permission: "consultation.conduct" },
        { href: "/doctor/quotations", label: "Quotations", permission: "quotation.confirm" },
        { href: "/doctor/follow-ups", label: "Follow-ups", permission: "followup.manage" },
        { href: "/doctor/availability", label: "Availability", permission: "consultation.propose" },
      ],
    },
  ],
  AGENCY_COORDINATOR: [
    { items: [{ href: "/coordinator", label: "Overview" }, ...AGENCY_DAY] },
    { title: "Patient care", items: AGENCY },
  ],
  TRAVEL_PARTNER: [{ items: [{ href: "/travel-partner", label: "Bookings", permission: "travel.fulfil" }] }],
  SUPER_ADMIN: [
    {
      items: [
        { href: "/admin", label: "Overview" },
        { href: "/admin/analytics", label: "Analytics", permission: "analytics.read" },
        { href: "/admin/approvals", label: "Approvals", permission: "hospital.approve" },
      ],
    },
    { title: "Patient care", items: [...AGENCY, ...AGENCY_DAY] },
    {
      title: "Catalogue",
      items: [
        { href: "/admin/hospitals", label: "Hospitals", permission: "hospital.approve" },
        { href: "/admin/doctors", label: "Doctors", permission: "doctor.approve" },
        { href: "/admin/treatments", label: "Treatments", permission: "treatment.manage" },
        { href: "/admin/benchmarks", label: "Price benchmarks", permission: "treatment.manage" },
        { href: "/admin/reviews", label: "Patient reviews", permission: "review.moderate" },
      ],
    },
    {
      title: "Money",
      items: [
        { href: "/admin/refunds", label: "Refunds", permission: "refund.approve" },
        { href: "/admin/payments", label: "Payments", permission: "invoice.manage" },
      ],
    },
    {
      title: "Platform",
      items: [
        { href: "/admin/users", label: "Users", permission: "user.manage" },
        { href: "/admin/roles", label: "Permissions", permission: "user.manage" },
        { href: "/admin/coordinators", label: "Coordinators", permission: "patient.assign" },
        { href: "/admin/data-requests", label: "Data requests", permission: "user.manage" },
        { href: "/admin/audit", label: "Audit trail", permission: "audit.read" },
        { href: "/admin/settings", label: "Settings", permission: "settings.manage" },
      ],
    },
  ],
};

const patientNavigation = (t: Dictionary["patient"]["nav"]): NavGroup[] => [
  {
    items: [
      { href: "/patient", label: t.overview },
      { href: "/patient/inquiries", label: t.inquiries },
      { href: "/patient/consultations", label: t.consultations },
      { href: "/patient/quotations", label: t.quotations },
      { href: "/patient/travel", label: t.travel },
      { href: "/patient/invoices", label: t.invoices },
      { href: "/patient/follow-ups", label: t.followUps },
    ],
  },
  {
    title: t.records,
    items: [
      { href: "/patient/messages", label: t.messages },
      { href: "/patient/documents", label: t.documents },
      { href: "/patient/verification", label: t.verification },
      { href: "/patient/profile", label: t.profile },
      { href: "/patient/privacy", label: t.privacy },
    ],
  },
];

export const navigationFor = (role: RoleCode, dictionary: Dictionary) => (role === "PATIENT" ? patientNavigation(dictionary.patient.nav) : STAFF[role]);
export const areaName = (role: RoleCode, dictionary: Dictionary) => (role === "PATIENT" ? dictionary.patient.nav.area : ROLE_NAMES[role]);
