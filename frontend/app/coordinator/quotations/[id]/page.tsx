import type { Metadata } from "next";
import { AgencyQuotation } from "@/features/agency/quotation";

export const metadata: Metadata = { title: "Quotation" };

export default async function Page({ params }: PageProps<"/coordinator/quotations/[id]">) {
  return <AgencyQuotation id={(await params).id} />;
}
