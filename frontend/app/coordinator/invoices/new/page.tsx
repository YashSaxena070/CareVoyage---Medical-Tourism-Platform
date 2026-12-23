import type { Metadata } from "next";
import { NewInvoice } from "@/features/agency/invoice-editor";

export const metadata: Metadata = { title: "New invoice" };

export default async function Page({ searchParams }: PageProps<"/coordinator/invoices/new">) {
  const { patient } = await searchParams;
  return <NewInvoice patientId={typeof patient === "string" ? patient : undefined} />;
}
