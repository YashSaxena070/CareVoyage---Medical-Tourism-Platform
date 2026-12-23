import type { Metadata } from "next";
import { NewTreatment } from "@/features/admin/treatments";

export const metadata: Metadata = { title: "Add a treatment" };

export default function Page() {
  return <NewTreatment />;
}
