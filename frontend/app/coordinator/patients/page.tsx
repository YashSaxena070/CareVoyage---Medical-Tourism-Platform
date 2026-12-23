import type { Metadata } from "next";
import { PatientList } from "@/features/agency/patients";

export const metadata: Metadata = { title: "Patients" };

export default function Page() {
  return <PatientList />;
}
