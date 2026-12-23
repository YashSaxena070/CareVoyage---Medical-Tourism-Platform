import { FollowUps } from "@/features/patient/follow-ups";
import { privateTitle } from "@/lib/server/private-page";

export const generateMetadata = privateTitle((d) => d.patient.followUps.title);

export default function Page() {
  return <FollowUps />;
}
