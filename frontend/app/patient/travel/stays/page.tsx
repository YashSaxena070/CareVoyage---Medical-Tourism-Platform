import { Stays } from "@/features/patient/stays";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.stays.title);

export default function Page() {
  return <Stays />;
}
