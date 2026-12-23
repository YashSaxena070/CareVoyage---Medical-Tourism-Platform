import type { Metadata } from "next";
import { QuotationDetail } from "@/features/care/quotations";

export const metadata: Metadata = { title: "Quotation" };

export default async function Page({ params }: PageProps<"/hospital/quotations/[id]">) {
  return <QuotationDetail area="hospital" id={(await params).id} />;
}
