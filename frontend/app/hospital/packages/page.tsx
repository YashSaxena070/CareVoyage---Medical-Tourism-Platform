import type { Metadata } from "next";
import { HospitalPackages } from "@/features/hospital/packages";

export const metadata: Metadata = { title: "Packages" };

export default function Page() {
  return <HospitalPackages />;
}
