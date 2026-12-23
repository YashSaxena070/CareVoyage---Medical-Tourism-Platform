"use client";

import { useId } from "react";
import { Switch } from "@/components/ui/switch";
import { useAccount } from "@/components/workspace/session";
import { WorkDashboard } from "@/features/work/work-dashboard";
import { useAction, useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import type { AvailabilityView } from "@/types/api";

/** While this is off, the automatic assignment skips the coordinator. */
function Availability() {
  const id = useId();
  const query = useApi<AvailabilityView>("/agency/availability");
  const change = useAction((available: boolean) => api.put("/agency/availability", { available }), { done: "Your availability was saved" });
  if (!query.data) return null;
  return (
    <div className="flex items-center gap-3">
      <Switch id={id} checked={change.isPending ? change.variables : query.data.available} disabled={change.isPending} onCheckedChange={(on) => change.mutate(on)} />
      <label htmlFor={id} className="text-sm font-medium">
        Accept new patients
      </label>
    </div>
  );
}

export function AgencyOverview() {
  const { role } = useAccount();
  return <WorkDashboard path="/agency/dashboard">{role === "AGENCY_COORDINATOR" && <Availability />}</WorkDashboard>;
}
