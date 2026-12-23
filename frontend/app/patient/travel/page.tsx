import { Travel } from "@/features/patient/travel";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.travel.title);

export default function Page() {
  return <Travel />;
}
