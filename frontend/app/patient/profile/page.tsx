import { Profile } from "@/features/patient/profile";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.profile.title);

export default function Page() {
  return <Profile />;
}
