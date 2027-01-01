import { ChevronDownIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** The look of a large control whose label stands inside it. */
export const BOX =
  "block h-17 w-full min-w-0 truncate rounded-[1.4rem] border-0 bg-white px-5 pt-6 pb-1.5 text-start text-[1.0625rem] font-medium text-ink-950 shadow-[inset_0_0_0_1px_var(--line),0_1rem_2rem_-1.5rem_rgb(46_42_150/0.45)] outline-none transition-shadow hover:shadow-[inset_0_0_0_1px_var(--brand-300),0_1rem_2rem_-1.25rem_rgb(46_42_150/0.6)] focus-visible:border-0 focus-visible:ring-3 focus-visible:ring-ring/60";

export function BoxField({ id, label, className, children }: { id: string; label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("relative min-w-0", className)}>
      <Label htmlFor={id} className="pointer-events-none absolute start-5 top-3 z-1 text-xs font-normal text-slate">
        {label}
      </Label>
      {children}
    </div>
  );
}

export function BoxSelect({ id, label, className, children, ...props }: { id: string; label: string } & ComponentProps<"select">) {
  return (
    <BoxField id={id} label={label} className={className}>
      <select id={id} className={cn(BOX, "cursor-pointer appearance-none pe-11")} {...props}>
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute end-5 bottom-3 size-4 text-brand-700" aria-hidden="true" />
    </BoxField>
  );
}
