import { InvoiceDetail } from "@/features/patient/invoices";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.invoices.title);

export default async function Page({ params }: PageProps<"/patient/invoices/[id]">) {
  return <InvoiceDetail id={(await params).id} />;
}
