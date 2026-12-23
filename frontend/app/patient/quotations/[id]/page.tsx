import { QuotationDetail } from "@/features/patient/quotations";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.quotations.title);

export default async function Page({ params }: PageProps<"/patient/quotations/[id]">) {
  return <QuotationDetail id={(await params).id} />;
}
