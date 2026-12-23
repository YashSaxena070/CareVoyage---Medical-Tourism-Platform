"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Notice } from "@/components/workspace/page";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/api";
import { words } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProfileStatus, SpecialtyView } from "@/types/api";

const STATES: Record<ProfileStatus, { label: string; tone: "info" | "warn" | "bad" | "good"; text: string }> = {
  DRAFT: { label: "Draft", tone: "warn", text: "This profile is not public. Send it for review when it is complete." },
  PENDING_REVIEW: { label: "Waiting for review", tone: "warn", text: "An administrator checks the details. The profile is not public until then." },
  VERIFIED: { label: "Verified", tone: "good", text: "The profile is public on the website." },
  REJECTED: { label: "Not accepted", tone: "bad", text: "Correct the profile and send it for review again." },
  SUSPENDED: { label: "Suspended", tone: "bad", text: "The profile is not public." },
};

export const PROFILE_STATES = (Object.keys(STATES) as ProfileStatus[]).map((value) => ({ value, label: STATES[value].label }));
export const ProfileState = ({ status }: { status: ProfileStatus }) => <Status value={status} label={STATES[status].label} />;

export function ProfileNotice({ status, reason, className, children }: { status: ProfileStatus; reason: string | null; className?: string; children?: ReactNode }) {
  const state = STATES[status];
  return (
    <Notice tone={state.tone} title={state.label} className={className}>
      {reason && <p>Reason: {reason}</p>}
      <p>{state.text}</p>
      {children}
    </Notice>
  );
}

export function useSpecialtyOptions() {
  const { data } = useApi<SpecialtyView[]>("/public/specialties");
  return (data ?? []).map((s) => ({ value: s.slug, label: s.name }));
}

/** The names of these specialties, in one line. */
export function useSpecialtyNames(slugs: string[]) {
  const options = useSpecialtyOptions();
  return slugs.map((slug) => options.find((o) => o.value === slug)?.label ?? words(slug)).join(", ");
}

/** A photo that may not be public yet. Its address alone does not open it, so it is loaded with the session. */
export function PrivatePhoto({ path, alt, className }: { path: string; alt: string; className?: string }) {
  const { data } = useQuery({ queryKey: ["photo", path], queryFn: async () => URL.createObjectURL((await api.file(path)).blob), staleTime: Infinity, gcTime: Infinity });
  // The file is already in the browser, so there is nothing to optimize
  // eslint-disable-next-line @next/next/no-img-element
  return data ? <img src={data} alt={alt} className={cn("size-full object-cover", className)} /> : <Skeleton className="size-full rounded-none" />;
}
