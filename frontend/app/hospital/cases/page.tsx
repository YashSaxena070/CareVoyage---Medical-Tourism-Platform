import type { Metadata } from "next";
import { CaseList } from "@/features/care/cases";

export const metadata: Metadata = { title: "Cases" };

export default function Page() {
  return <CaseList area="hospital" />;
}
