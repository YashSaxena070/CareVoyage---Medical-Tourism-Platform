import type { Metadata } from "next";
import { Approvals } from "@/features/admin/approvals";

export const metadata: Metadata = { title: "Approvals" };

export default function Page() {
  return <Approvals />;
}
