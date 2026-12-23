import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NewQuotation } from "@/features/care/quotation-editor";

export const metadata: Metadata = { title: "New quotation" };

/** A quotation always belongs to a case, so the address names it. */
export default async function Page({ searchParams }: PageProps<"/hospital/quotations/new">) {
  const { case: caseId } = await searchParams;
  if (typeof caseId !== "string") redirect("/hospital/cases?status=CONSULTED");
  return <NewQuotation caseId={caseId} />;
}
