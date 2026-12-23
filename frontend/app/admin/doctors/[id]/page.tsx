import type { Metadata } from "next";
import { AdminDoctor } from "@/features/admin/doctors";

export const metadata: Metadata = { title: "Doctor" };

export default async function Page({ params }: PageProps<"/admin/doctors/[id]">) {
  return <AdminDoctor id={(await params).id} />;
}
