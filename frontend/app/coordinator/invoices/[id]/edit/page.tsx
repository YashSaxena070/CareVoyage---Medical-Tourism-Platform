import type { Metadata } from "next";
import { EditInvoice } from "@/features/agency/invoice-editor";

export const metadata: Metadata = { title: "Edit the invoice" };

export default async function Page({ params }: PageProps<"/coordinator/invoices/[id]/edit">) {
  return <EditInvoice id={(await params).id} />;
}
