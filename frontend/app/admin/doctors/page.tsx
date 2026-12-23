import type { Metadata } from "next";
import { AdminDoctors } from "@/features/admin/doctors";

export const metadata: Metadata = { title: "Doctors" };

export default function Page() {
  return <AdminDoctors />;
}
