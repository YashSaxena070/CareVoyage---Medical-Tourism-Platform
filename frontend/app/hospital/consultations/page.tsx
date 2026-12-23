import type { Metadata } from "next";
import { ConsultationList } from "@/features/care/consultations";

export const metadata: Metadata = { title: "Consultations" };

export default function Page() {
  return <ConsultationList area="hospital" />;
}
