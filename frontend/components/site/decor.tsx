import type { CSSProperties, ReactNode } from "react";
import { picture, type ModelName } from "@/features/organ/atlas";
import { cn } from "@/lib/utils";

/** Soft spheres behind the glass of a window. */
export function Orbs({ night }: { night?: boolean }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      <span className={cn("orb drift end-[-6rem] top-[-9rem] w-[30rem]", night && "[--shine:0.35]")} />
      <span className="orb orb-pink drift start-[-7rem] bottom-[-10rem] w-[24rem] [--shine:0.34] [animation-delay:-9s]" />
      {!night && <span className="orb orb-sky bob start-[38%] top-[-5rem] w-44 [--blur:1.6rem] [--shine:0.5]" />}
    </div>
  );
}

/** An icon in a small glass ball. */
export function Bubble({ children, night, className }: { children: ReactNode; night?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("bubble size-13 [&>svg]:size-5.5", night && "bubble-night", className)}>
      {children}
    </span>
  );
}

/** A still picture of a 3D model. It is decoration: the text next to it says what it stands for. */
export function OrganPicture({ model, size = "thumb", className }: { model: ModelName; size?: "poster" | "thumb" | "icon"; className?: string }) {
  const pixels = { poster: 960, thumb: 384, icon: 128 }[size];
  return (
    // The pictures are already as small as they can be
    // eslint-disable-next-line @next/next/no-img-element
    <img src={picture(model, size)} alt="" width={pixels} height={pixels} loading="lazy" decoding="async" className={cn("pointer-events-none aspect-square h-auto shrink-0 select-none", className)} />
  );
}

/** A band of huge words that moves sideways while the page scrolls. Every word is also a link somewhere else on the page. */
export function WordBand({ items, className }: { items: { text: string; model: ModelName }[]; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("overflow-x-clip py-10 md:py-16", className)}>
      <div className="slide-by flex w-max items-center gap-x-[3vw] ps-[4vw]" style={{ "--from": "0%", "--to": "-34%" } as CSSProperties}>
        {items.map(({ text, model }, i) => (
          <span key={text} className="flex items-center gap-x-[3vw]">
            <span className={cn("giant pb-[0.12em]", i % 2 ? "text-pale" : "text-shine")}>{text}</span>
            <OrganPicture model={model} className="w-[clamp(4rem,10vw,10rem)]" />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Places on circles that turn slowly around a model. */
export function Orbits({ model, labels, className }: { model: ModelName; labels: string[]; className?: string }) {
  const rings = [22, 34, 45.5];
  const shown = labels.slice(0, 9);
  return (
    <div aria-hidden="true" className={cn("orbits", className)}>
      <span className="orb inset-[22%] [--blur:3rem] [--shine:0.45]" />
      <OrganPicture model={model} size="poster" className="bob absolute inset-[31%] w-[38%]" />
      {rings.map((far, i) => (
        <span key={far} className="orbit-ring" style={{ "--far": `${far}cqw`, "--round": `${18 + i * 11}s` } as CSSProperties} />
      ))}
      <div className="orbit absolute inset-0 [--round:120s]">
        {shown.map((label, i) => (
          <span key={label} className={cn("orbit-place", i % 2 && "@max-sm:hidden")} style={{ "--at": `${(360 / shown.length) * i - 60}deg`, "--far": `${rings[(i * 2) % 3]}cqw` } as CSSProperties}>
            <span className="flex items-center gap-[0.6em] rounded-full bg-white py-[0.4em] ps-[0.75em] pe-[1em] text-[clamp(0.7rem,2.6cqw,0.875rem)] font-medium text-ink-900 shadow-soft">
              <span className="size-[0.55em] rounded-full bg-brand-600 ring-[0.25em] ring-brand-100" />
              {label}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
