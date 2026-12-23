import type { Metadata } from "next";
import { NewDoctor } from "@/features/hospital/doctors";

export const metadata: Metadata = { title: "Add a doctor" };

export default function Page() {
  return <NewDoctor />;
}
