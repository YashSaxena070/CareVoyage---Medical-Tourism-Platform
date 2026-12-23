import type { Metadata } from "next";
import { HospitalProfile } from "@/features/hospital/profile";

export const metadata: Metadata = { title: "Hospital profile" };

export default function Page() {
  return <HospitalProfile />;
}
