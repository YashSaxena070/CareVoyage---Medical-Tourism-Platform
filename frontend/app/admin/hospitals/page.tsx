import type { Metadata } from "next";
import { AdminHospitals } from "@/features/admin/hospitals";

export const metadata: Metadata = { title: "Hospitals" };

export default function Page() {
  return <AdminHospitals />;
}
