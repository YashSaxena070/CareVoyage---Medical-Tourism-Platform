import { BadgeCheckIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-md bg-mist px-2 py-1 text-xs font-medium text-navy-800 ring-1 ring-line ring-inset", className)}>{children}</span>;
}

/** Made-up content must be recognisable wherever it appears. */
export function DemoTag({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-700/20 ring-inset">{children}</span>;
}

export function CheckedNote({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-green-700">
      <BadgeCheckIcon className="size-4" aria-hidden="true" />
      {children}
    </span>
  );
}
