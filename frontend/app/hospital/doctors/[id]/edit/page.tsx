import type { Metadata } from "next";
import { EditDoctor } from "@/features/hospital/doctors";

export const metadata: Metadata = { title: "Edit a doctor" };

export default async function Page({ params }: PageProps<"/hospital/doctors/[id]/edit">) {
  return <EditDoctor id={(await params).id} />;
}
