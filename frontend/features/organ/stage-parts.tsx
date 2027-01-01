"use client";

import { ArrowUpRightIcon, HeartIcon, PauseIcon, PlaneIcon, PlayIcon, RotateCcwIcon, RotateCwIcon } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Monogram } from "@/components/site/monogram";
import { setCalm, useCalm } from "@/components/site/motion";
import { SiteLink } from "@/components/site/site-link";
import { useLocale, useMessages } from "@/i18n/client";
import { shortDate, time } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MODELS, MOODS, picture, type ModelName } from "./atlas";
import type { Anchor, OrganHandle } from "./organ-view";
import type { StageDoctor, StageTreatment } from "./stage-types";

/** The dark window with the clearing at night. Its light takes on the colours of the model. */
export function Scene({ model, view = "overview", className, label, onUse, children, ref }: { model: ModelName; view?: "intro" | "overview"; className?: string; label?: string; onUse?: () => void; children: ReactNode; ref?: RefObject<HTMLElement | null> }) {
  const frame = useRef(0);
  return (
    <section
      ref={ref}
      aria-label={label}
      data-view={view}
      className={cn("stage", className)}
      style={{ "--warm": MOODS[model].warm, "--cool": MOODS[model].cool, "--reach": MODELS[model].reach } as CSSProperties}
      onPointerDown={onUse}
      onKeyDown={onUse}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const stage = event.currentTarget, x = event.clientX / window.innerWidth - 0.5, y = event.clientY / window.innerHeight - 0.5;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          stage.style.setProperty("--look-x", x.toFixed(3));
          stage.style.setProperty("--look-y", y.toFixed(3));
        });
      }}
    >
      <div aria-hidden="true" className="stage-scene">
        <span className="stage-glow drift" />
      </div>
      <div aria-hidden="true" className="stage-panel" />
      {children}
    </section>
  );
}


/** Turning by button, and a way to stop everything that moves. */
export function Controls({ model, organ }: { model: ModelName; organ: RefObject<OrganHandle | null> }) {
  const t = useMessages("stage");
  const calm = useCalm();
  const button = "grid size-9 shrink-0 place-items-center rounded-full text-ink-900 outline-none transition-colors hover:bg-ink-950 hover:text-white focus-visible:ring-3 focus-visible:ring-brand-400";
  return (
    <div className="stage-controls">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={picture(model, "icon")} alt="" width={40} height={40} className="me-2 size-10 rounded-full bg-[radial-gradient(circle_at_30%_25%,#6b74ff,#1b1d4e)] p-0.5" />
      <span className="stage-turn me-2 text-[0.8125rem] leading-tight font-medium text-ink-950">{t.drag}</span>
      <button type="button" aria-label={t.left} onClick={() => organ.current?.turn(-0.7)} className={cn("stage-turn", button)}>
        <RotateCwIcon className="size-4" aria-hidden="true" />
      </button>
      <button type="button" aria-label={t.right} onClick={() => organ.current?.turn(0.7)} className={cn("stage-turn", button)}>
        <RotateCcwIcon className="size-4" aria-hidden="true" />
      </button>
      <button type="button" aria-label={calm ? t.play : t.pause} onClick={() => setCalm(!calm)} className={cn(button, "ms-0.5 bg-brand-100")}>
        {calm ? <PlayIcon className="size-4 fill-current" aria-hidden="true" /> : <PauseIcon className="size-4 fill-current" aria-hidden="true" />}
      </button>
    </div>
  );
}

/** A note that belongs to a place on the model. The line between both is drawn by `useLeader`. `plain`: without the hint that it is no medical advice. */
export function Callout({ title, text, english, href, dot, plain, children }: { title: string; text: string; english?: boolean; href?: string; dot?: RefObject<HTMLSpanElement | null>; plain?: boolean; children?: ReactNode }) {
  const t = useMessages("stage");
  return (
    <div className="stage-callout">
      <span ref={dot} aria-hidden="true" className="stage-callout-dot" />
      <div key={title} className="enter-sharp">
        <h3 className="stage-callout-title">{title}</h3>
        <p lang={english ? "en" : undefined} className="stage-callout-text">{text}</p>
        {href && (
          <SiteLink href={href} className="stage-callout-more inline-flex items-center gap-1 rounded-sm text-sm font-medium text-white underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-3 focus-visible:ring-white/70">
            {t.more}
            <ArrowUpRightIcon className="size-4 rtl:-scale-x-100" aria-hidden="true" />
          </SiteLink>
        )}
        {children}
        {!plain && <p className="stage-callout-note">{t.note}</p>}
      </div>
    </div>
  );
}

/** In milliseconds, a little longer than the movement of `.stage-organ` in `stage.css`. */
const GLIDE = 1500;

/** Keeps a line between the dot of the callout and the chosen place, picture by picture. */
export function useLeader() {
  const stage = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const line = useRef<SVGPathElement>(null);
  /** Where the line starts and where the picture of the model begins. `null`: there is no line in this layout. */
  const ends = useRef<{ x: number; y: number; left: number; top: number } | null | undefined>(undefined);
  const gliding = useRef(0);

  // Measuring for every picture would be slow. It only happens after a change, for as long as the parts glide to their places.
  useEffect(() => {
    const again = () => {
      ends.current = undefined;
      gliding.current = performance.now() + GLIDE;
    };
    again();
    const size = new ResizeObserver(again);
    for (const element of [stage.current, host.current, dot.current?.parentElement]) if (element) size.observe(element);
    return () => size.disconnect();
  });
  const measure = () => {
    const frame = stage.current?.getBoundingClientRect(), organ = host.current?.getBoundingClientRect(), from = dot.current?.getBoundingClientRect();
    if (!frame || !organ || !from || !line.current?.ownerSVGElement?.clientWidth) return null;
    return { x: from.left + from.width / 2 - frame.left, y: from.top + from.height / 2 - frame.top, left: organ.left - frame.left, top: organ.top - frame.top };
  };

  const follow = (anchor: Anchor | null) => {
    const path = line.current;
    if (!path) return;
    if (ends.current === undefined || (ends.current && performance.now() < gliding.current)) ends.current = measure();
    if (!anchor || !ends.current) {
      path.style.opacity = "0";
      return;
    }
    const { x, y, left, top } = ends.current;
    const toX = left + anchor.x, toY = top + anchor.y;
    path.setAttribute("d", `M${x.toFixed(1)} ${y.toFixed(1)} C${(x + (toX - x) * 0.45).toFixed(1)} ${y.toFixed(1)} ${(toX + (x - toX) * 0.12).toFixed(1)} ${(toY + (y - toY) * 0.5).toFixed(1)} ${toX.toFixed(1)} ${toY.toFixed(1)}`);
    path.style.opacity = String(Math.max(0.25, Math.min(1, 0.6 + anchor.front)));
  };
  const drawing = (
    <svg aria-hidden="true" className="stage-leader">
      <path ref={line} style={{ opacity: 0 }} />
    </svg>
  );
  return { stage, host, dot, follow, drawing };
}

const BEAT = "M0 104h70l10-9 11 9h22l9 7 15-86 18 128 14-62 9 13h40l14-15 16 15h58l10-9 11 9h22l9 7 15-86 18 128 14-62 9 13h40l14-15 16 15h72";
const WAVE = "M0 96c34-4 40-44 78-42 40 2 42 82 84 84 42 2 50-94 96-94 44 0 50 72 92 74 40 2 46-58 86-60 38-2 48 44 82 44 26 0 36-22 52-26";

/** Lines for the right side of the stage. They are decoration; the only fact on them is how long people stay. */
export function Wave({ heart, children }: { heart?: boolean; children?: ReactNode }) {
  const Icon = heart ? HeartIcon : PlaneIcon;
  const line = heart ? BEAT : WAVE;
  return (
    <div className="stage-wave">
      <svg aria-hidden="true" viewBox="0 0 570 200" preserveAspectRatio="none" className="stage-wave-lines w-full">
        {[20, 74, 128, 182].map((y) => (
          <path key={y} d={`M0 ${y}h570`} className="stage-grid" vectorEffect="non-scaling-stroke" />
        ))}
        <path d={line} className="stage-line" vectorEffect="non-scaling-stroke" />
      </svg>
      {/* A narrow window runs along a brighter copy of the line. The copy moves the other way, so it stays in place. */}
      <div aria-hidden="true" className="stage-wave-lines stage-sweep">
        <svg viewBox="0 0 570 200" preserveAspectRatio="none">
          <path d={line} className="stage-spark" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      {children && (
        <div className="stage-stay">
          <span className="rounded-xl bg-white px-3.5 py-2 text-sm whitespace-nowrap text-ink-950 shadow-lg">{children}</span>
          <span aria-hidden="true" className="stage-stay-line h-8 border-s border-dashed border-white/70" />
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-white text-brand-600 shadow-lg">
            <Icon className="size-4 fill-current" />
          </span>
        </div>
      )}
    </div>
  );
}

/** Small bars that hint at a price range, next to the estimate itself. */
export function PricePill({ treatment }: { treatment: StageTreatment }) {
  const { price } = useMessages("common");
  if (!treatment.price) return null;
  return (
    <div className="stage-price">
      <span>
        <span className="block text-xs text-slate">{price.marketEstimate}</span>
        <span key={treatment.slug} className="enter-sharp mt-0.5 block text-xl font-medium tracking-tight whitespace-nowrap text-ink-950 tabular-nums">{treatment.price}</span>
      </span>
      <span aria-hidden="true" className="flex h-9 items-end gap-1">
        {[38, 56, 74, 88, 100].map((height, i) => (
          <span key={height} className="stage-bar" style={{ height: `${height}%`, "--i": i } as CSSProperties} />
        ))}
      </span>
    </div>
  );
}

const never = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The next free video consultations, like a calendar entry. */
export function Doctors({ doctors, zone, specialty }: { doctors: StageDoctor[]; zone: string; specialty?: string }) {
  const t = useMessages("stage");
  const common = useMessages("common");
  const locale = useLocale();
  const timeZone = useSyncExternalStore(never, browserZone, () => zone);
  if (doctors.length === 0) return null;
  return (
    <div className="stage-doctors">
      <div className="flex items-center justify-between gap-3 px-1">
        <h3 className="text-[0.9375rem] leading-tight font-medium text-white">{t.talk}</h3>
        <SiteLink
          href={specialty ? `/doctors?specialty=${specialty}` : "/doctors"}
          aria-label={t.allDoctors}
          title={t.allDoctors}
          className="grid size-8 shrink-0 place-items-center rounded-full border border-white/35 text-white outline-none transition-colors hover:bg-white hover:text-ink-950 focus-visible:ring-3 focus-visible:ring-white/70"
        >
          <ArrowUpRightIcon className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        </SiteLink>
      </div>
      <ul className="stage-visits" aria-label={t.talk}>
        {doctors.map((doctor) => (
          <li key={doctor.slug} className="enter-sharp">
            <SiteLink href={`/doctors/${doctor.slug}`} className="stage-visit">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.9375rem] font-medium">{doctor.name}</span>
                <span lang="en" className="block truncate text-xs text-white">{doctor.headline}</span>
                {doctor.next ? (
                  <time dateTime={doctor.next} suppressHydrationWarning className="stage-visit-time flex items-center gap-2">
                    <span className="text-2xl leading-none font-medium tabular-nums" suppressHydrationWarning>{time(doctor.next, locale, timeZone)}</span>
                    <span className="rounded-full bg-ink-950/35 px-2 py-0.5 text-xs whitespace-nowrap" suppressHydrationWarning>{shortDate(doctor.next, locale, timeZone)}</span>
                  </time>
                ) : (
                  <span className="mt-3 block truncate text-xs text-white">{doctor.hospital}</span>
                )}
              </span>
              <span className="flex flex-col items-end justify-between gap-2">
                <Monogram name={doctor.name} className="size-10 bg-white/90 text-sm text-brand-800" />
                {doctor.demo && <span className="rounded-full bg-ink-950/45 px-2 py-0.5 text-[0.6875rem]">{common.demo}</span>}
              </span>
            </SiteLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
