import type { Metadata } from "next";
import { AdminTreatments } from "@/features/admin/treatments";

export const metadata: Metadata = { title: "Treatments" };

export default function Page() {
  return <AdminTreatments />;
}
