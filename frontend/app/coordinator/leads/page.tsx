import type { Metadata } from "next";
import { LeadList } from "@/features/agency/leads";

export const metadata: Metadata = { title: "Website enquiries" };

export default function Page() {
  return <LeadList />;
}
