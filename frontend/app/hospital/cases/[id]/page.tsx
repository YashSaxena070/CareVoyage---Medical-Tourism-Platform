import type { Metadata } from "next";
import { CaseView } from "@/features/care/case-detail";

export const metadata: Metadata = { title: "Case" };

export default async function Page({ params }: PageProps<"/hospital/cases/[id]">) {
  return <CaseView area="hospital" id={(await params).id} />;
}
