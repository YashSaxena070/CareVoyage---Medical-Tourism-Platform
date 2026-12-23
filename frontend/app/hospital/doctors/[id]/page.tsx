import type { Metadata } from "next";
import { HospitalDoctor } from "@/features/hospital/doctors";

export const metadata: Metadata = { title: "Doctor" };

export default async function Page({ params }: PageProps<"/hospital/doctors/[id]">) {
  return <HospitalDoctor id={(await params).id} />;
}
