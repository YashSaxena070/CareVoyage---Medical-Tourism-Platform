import { Verification } from "@/features/patient/verification";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.verification.title);

export default function Page() {
  return <Verification />;
}
