import { Quotations } from "@/features/patient/quotations";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.quotations.title);

export default function Page() {
  return <Quotations />;
}
