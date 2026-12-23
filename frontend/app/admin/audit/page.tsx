import type { Metadata } from "next";
import { AuditTrail } from "@/features/admin/audit";

export const metadata: Metadata = { title: "Audit trail" };

export default function Page() {
  return <AuditTrail />;
}
