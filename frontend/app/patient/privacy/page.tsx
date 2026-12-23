import { Privacy } from "@/features/patient/privacy";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.privacy.title);

export default function Page() {
  return <Privacy />;
}
