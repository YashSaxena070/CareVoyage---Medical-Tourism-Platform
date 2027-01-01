import { cn } from "@/lib/utils";

/** An open ring with a route running through it. */
export function LogoMark({ light, className }: { light?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <path d="M23.6 6.8A12 12 0 1 0 28 15.2" stroke={light ? "#ffffff" : "var(--ink-900)"} strokeWidth="2.3" strokeLinecap="round" />
      <path d="M10.4 13.2 16 21.4 27 6.2" stroke={light ? "var(--brand-300)" : "var(--brand-600)"} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10.4" cy="13.2" r="2.3" fill={light ? "var(--brand-300)" : "var(--brand-600)"} />
    </svg>
  );
}

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <span dir="ltr" className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark light={light} />
      <span className={cn("font-heading text-[1.4rem] leading-none font-semibold tracking-[-0.02em]", light ? "text-white" : "text-ink-950")}>CareVoyage</span>
    </span>
  );
}
