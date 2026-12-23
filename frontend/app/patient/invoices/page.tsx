import { Invoices } from "@/features/patient/invoices";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.invoices.title);

export default function Page() {
  return <Invoices />;
}
