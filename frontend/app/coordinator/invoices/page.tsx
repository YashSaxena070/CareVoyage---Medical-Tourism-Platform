import type { Metadata } from "next";
import { InvoiceCentre } from "@/features/agency/invoices";

export const metadata: Metadata = { title: "Invoices" };

export default function Page() {
  return <InvoiceCentre />;
}
