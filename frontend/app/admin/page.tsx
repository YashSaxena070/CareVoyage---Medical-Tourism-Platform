import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { WorkDashboard } from "@/features/work/work-dashboard";

export const metadata: Metadata = { title: "Overview" };

export default function Page() {
  return (
    <WorkDashboard path="/admin/dashboard">
      <Button asChild variant="outline">
        <Link href="/admin/analytics">Open the analytics</Link>
      </Button>
    </WorkDashboard>
  );
}
