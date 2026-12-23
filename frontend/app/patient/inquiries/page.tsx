import { Inquiries } from "@/features/patient/inquiries";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.inquiries.title);

export default function Page() {
  return <Inquiries />;
}
