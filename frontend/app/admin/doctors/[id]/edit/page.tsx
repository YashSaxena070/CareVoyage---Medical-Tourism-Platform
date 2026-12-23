import type { Metadata } from "next";
import { EditDoctorProfile } from "@/features/admin/doctors";

export const metadata: Metadata = { title: "Edit a doctor" };

export default async function Page({ params }: PageProps<"/admin/doctors/[id]/edit">) {
  return <EditDoctorProfile id={(await params).id} />;
}
