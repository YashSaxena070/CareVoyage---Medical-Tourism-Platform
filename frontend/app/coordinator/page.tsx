import type { Metadata } from "next";
import { AgencyOverview } from "@/features/agency/overview";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <AgencyOverview />;
}
