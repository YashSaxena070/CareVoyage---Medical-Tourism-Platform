import type { Metadata } from "next";
import { EditHospital } from "@/features/admin/hospitals";

export const metadata: Metadata = { title: "Edit a hospital" };

export default async function Page({ params }: PageProps<"/admin/hospitals/[id]/edit">) {
  return <EditHospital id={(await params).id} />;
}
