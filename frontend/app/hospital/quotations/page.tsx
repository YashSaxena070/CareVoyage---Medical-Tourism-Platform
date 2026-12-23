import type { Metadata } from "next";
import { QuotationList } from "@/features/care/quotations";

export const metadata: Metadata = { title: "Quotations" };

export default function Page() {
  return <QuotationList area="hospital" />;
}
