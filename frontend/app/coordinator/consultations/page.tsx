import type { Metadata } from "next";
import { AgencyConsultations } from "@/features/agency/consultations";

export const metadata: Metadata = { title: "Consultations" };

export default function Page() {
  return <AgencyConsultations />;
}
