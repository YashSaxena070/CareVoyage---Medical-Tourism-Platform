import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const TONES = [
  "bg-[radial-gradient(circle_at_30%_20%,#fff,#dfe1ff_45%,#b9bfff)] text-brand-900",
  "bg-[radial-gradient(circle_at_30%_20%,#fff,#ffe0ef_45%,#f6b9dc)] text-[#6b1c4d]",
  "bg-[radial-gradient(circle_at_30%_20%,#fff,#dbecff_45%,#a9cfff)] text-[#123f76]",
];

/** Initials instead of a stock photo of somebody else. They are decoration next to the full name, so they are not part of the text. */
export function Monogram({ name, className }: { name: string; className?: string }) {
  const tone = TONES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TONES.length];
  return (
    <span aria-hidden="true" data-initials={initials(name)} className={cn("grid size-16 shrink-0 place-items-center rounded-full font-heading text-xl font-medium shadow-[inset_0_0_0_1px_rgb(255_255_255/0.8),0_0.6rem_1.2rem_-0.6rem_rgb(46_42_150/0.45)] before:content-[attr(data-initials)]", tone, className)} />
  );
}
