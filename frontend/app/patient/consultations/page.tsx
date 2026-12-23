import { Consultations } from "@/features/patient/consultations";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.consultations.title);

export default function Page() {
  return <Consultations />;
}
