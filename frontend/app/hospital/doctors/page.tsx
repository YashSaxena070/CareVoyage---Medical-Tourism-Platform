import type { Metadata } from "next";
import { HospitalDoctors } from "@/features/hospital/doctors";

export const metadata: Metadata = { title: "Doctors" };

export default function Page() {
  return <HospitalDoctors />;
}
