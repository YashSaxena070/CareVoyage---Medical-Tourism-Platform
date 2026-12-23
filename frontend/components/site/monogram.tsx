import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const TONES = ["bg-teal-50 text-teal-800", "bg-green-50 text-green-700", "bg-[#e9eff6] text-navy-800"];

/** Initials instead of a stock photo of somebody else. They are decoration next to the full name, so they are not part of the text. */
export function Monogram({ name, className }: { name: string; className?: string }) {
  const tone = TONES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TONES.length];
  return (
    <span aria-hidden="true" data-initials={initials(name)} className={cn("grid size-16 shrink-0 place-items-center rounded-full font-heading text-xl font-medium ring-1 ring-navy-900/10 ring-inset before:content-[attr(data-initials)]", tone, className)} />
  );
}
