import { PatientOverview } from "@/features/patient/overview";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.nav.overview);

export default function Page() {
  return <PatientOverview />;
}
