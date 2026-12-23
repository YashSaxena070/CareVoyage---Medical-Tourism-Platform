import type { Metadata } from "next";
import { AgencyInvoice } from "@/features/agency/invoices";

export const metadata: Metadata = { title: "Invoice" };

export default async function Page({ params }: PageProps<"/coordinator/invoices/[id]">) {
  return <AgencyInvoice id={(await params).id} />;
}
