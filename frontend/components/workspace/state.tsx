"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { RotateCwIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useErrorText } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMessages } from "@/i18n/client";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

/** The record does not exist, or this person may not see it (any more). */
const isMissing = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 403);

export function LoadError({ error, retry }: { error: unknown; retry?: () => void }) {
  const t = useMessages("workspace");
  const common = useMessages("common");
  const errorText = useErrorText();
  const missing = isMissing(error);
  return (
    <div role="alert" className="sheet rounded-3xl px-6 py-12 text-center">
      <p className="font-semibold">{t.state.failed}</p>
      <p className="mx-auto mt-2 max-w-md leading-6 text-slate">{missing ? t.state.missing : errorText(error)}</p>
      {retry && !missing && (
        <Button variant="outline" className="mt-5" onClick={() => retry()}>
          <RotateCwIcon aria-hidden="true" />
          {common.retry}
        </Button>
      )}
    </div>
  );
}

/**
 * Shows the data as soon as it is there, and a placeholder or the reason until then. A failed reload keeps the data on the screen,
 * unless access has ended meanwhile, for example because a colleague looks after the patient now.
 */
export function Loaded<T>({ query, children, skeleton }: { query: UseQueryResult<T>; children: (data: T) => ReactNode; skeleton?: ReactNode }) {
  if (query.data !== undefined && !isMissing(query.error)) return <div className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")}>{children(query.data)}</div>;
  if (query.error) return <LoadError error={query.error} retry={() => void query.refetch()} />;
  return skeleton ?? <BlockSkeleton />;
}

export function Empty({ title, text, children, className }: { title?: ReactNode; text?: ReactNode; children?: ReactNode; className?: string }) {
  const t = useMessages("workspace");
  return (
    <div className={cn("rounded-3xl border border-dashed border-brand-300 bg-white/50 px-6 py-12 text-center", className)}>
      <p className="font-semibold">{title ?? t.state.empty}</p>
      {text && <p className="mx-auto mt-2 max-w-md leading-6 text-slate">{text}</p>}
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function BlockSkeleton({ rows = 4 }: { rows?: number }) {
  const common = useMessages("common");
  return (
    <div role="status" aria-label={common.loading} className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-3xl" />
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-10 w-64" />
      <BlockSkeleton />
    </div>
  );
}
