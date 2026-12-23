import type { Metadata } from "next";
import { VerificationList } from "@/features/agency/verifications";

export const metadata: Metadata = { title: "Identity checks" };

export default function Page() {
  return <VerificationList />;
}
