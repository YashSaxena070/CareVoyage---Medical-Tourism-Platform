import type { Metadata } from "next";
import { WorkDashboard } from "@/features/work/work-dashboard";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return <WorkDashboard path="/hospital/dashboard" />;
}
