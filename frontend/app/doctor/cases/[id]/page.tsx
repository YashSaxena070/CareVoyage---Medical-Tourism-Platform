import type { Metadata } from "next";
import { CaseView } from "@/features/care/case-detail";

export const metadata: Metadata = { title: "Case" };

export default async function Page({ params }: PageProps<"/doctor/cases/[id]">) {
  return <CaseView area="doctor" id={(await params).id} />;
}
