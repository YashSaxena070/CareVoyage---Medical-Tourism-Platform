import type { Metadata } from "next";
import { VerificationView } from "@/features/agency/verifications";

export const metadata: Metadata = { title: "Identity check" };

export default async function Page({ params }: PageProps<"/coordinator/verifications/[id]">) {
  return <VerificationView id={(await params).id} />;
}
