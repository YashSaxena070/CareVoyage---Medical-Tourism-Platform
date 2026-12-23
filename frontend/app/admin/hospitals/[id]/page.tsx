import type { Metadata } from "next";
import { AdminHospital } from "@/features/admin/hospitals";

export const metadata: Metadata = { title: "Hospital" };

export default async function Page({ params }: PageProps<"/admin/hospitals/[id]">) {
  return <AdminHospital id={(await params).id} />;
}
