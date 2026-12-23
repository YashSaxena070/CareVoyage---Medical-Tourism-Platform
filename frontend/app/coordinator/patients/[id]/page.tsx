import type { Metadata } from "next";
import { PatientView } from "@/features/agency/patient";

export const metadata: Metadata = { title: "Patient" };

export default async function Page({ params }: PageProps<"/coordinator/patients/[id]">) {
  return <PatientView id={(await params).id} />;
}
