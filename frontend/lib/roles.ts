import type { RoleCode } from "@/types/api";

const HOME: Record<RoleCode, string> = {
  PATIENT: "/patient",
  HOSPITAL_ADMIN: "/hospital",
  DOCTOR: "/doctor",
  AGENCY_COORDINATOR: "/coordinator",
  TRAVEL_PARTNER: "/travel-partner",
  SUPER_ADMIN: "/admin",
};

export const ROLE_NAMES: Record<RoleCode, string> = {
  PATIENT: "Patient",
  HOSPITAL_ADMIN: "Hospital representative",
  DOCTOR: "Doctor",
  AGENCY_COORDINATOR: "Coordinator",
  TRAVEL_PARTNER: "Travel partner",
  SUPER_ADMIN: "Administrator",
};

export const isRole = (value: unknown): value is RoleCode => typeof value === "string" && value in HOME;
export const homeOf = (role: RoleCode) => HOME[role];

interface Area {
  path: string;
  /** Without roles, everybody who is signed in may open it. */
  roles?: RoleCode[];
  /** Staff areas are in English only. */
  staff: boolean;
}

const AREAS: Area[] = [
  { path: "/patient", roles: ["PATIENT"], staff: false },
  { path: "/account", staff: false },
  { path: "/hospital", roles: ["HOSPITAL_ADMIN"], staff: true },
  { path: "/doctor", roles: ["DOCTOR"], staff: true },
  { path: "/coordinator", roles: ["AGENCY_COORDINATOR", "SUPER_ADMIN"], staff: true },
  { path: "/travel-partner", roles: ["TRAVEL_PARTNER"], staff: true },
  { path: "/admin", roles: ["SUPER_ADMIN"], staff: true },
];

export const areaOf = (path: string) => AREAS.find((a) => path === a.path || path.startsWith(`${a.path}/`));

/** Accepts only addresses of our own dashboards, so a link can never send somebody to another website after signing in. */
export function safeNext(next: string | null | undefined, role: RoleCode) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return HOME[role];
  const area = areaOf(next.split(/[?#]/)[0]);
  return area && (!area.roles || area.roles.includes(role)) ? next : HOME[role];
}
