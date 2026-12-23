import type { Metadata } from "next";
import { EditTreatment } from "@/features/admin/treatments";

export const metadata: Metadata = { title: "Treatment" };

export default async function Page({ params }: PageProps<"/admin/treatments/[slug]">) {
  return <EditTreatment slug={(await params).slug} />;
}
