import type { Metadata } from "next";
import { NewDoctorProfile } from "@/features/admin/doctors";

export const metadata: Metadata = { title: "Add a doctor" };

export default function Page() {
  return <NewDoctorProfile />;
}
