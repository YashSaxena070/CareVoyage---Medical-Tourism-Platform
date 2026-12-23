import { Messages } from "@/features/patient/messages";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.messages.title);

export default function Page() {
  return <Messages />;
}
