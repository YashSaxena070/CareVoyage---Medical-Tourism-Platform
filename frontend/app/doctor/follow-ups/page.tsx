import type { Metadata } from "next";
import { FollowUpList } from "@/features/care/follow-ups";

export const metadata: Metadata = { title: "Follow-ups" };

export default function Page() {
  return <FollowUpList area="doctor" />;
}
