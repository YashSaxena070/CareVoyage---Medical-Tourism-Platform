import { Documents } from "@/features/patient/documents";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.documents.title);

export default function Page() {
  return <Documents />;
}
