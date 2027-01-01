"use client";

import { ArrowDownIcon, ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCalm } from "@/components/site/motion";
import { SiteLink } from "@/components/site/site-link";
import { Words } from "@/components/site/words";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { cn } from "@/lib/utils";
import { picture, type ModelName } from "./atlas";
import { OrganView, prefetchModel, type OrganHandle } from "./organ-view";
import { fitting } from "./fitting";
import { Callout, Controls, Doctors, PricePill, Scene, useLeader, Wave } from "./stage-parts";
import type { StageData, StageSpecialty } from "./stage-types";

interface Props {
  data: StageData;
  /** Fills the left side until somebody chooses a specialty. */
  intro: ReactNode;
  /** The address of the page keeps the choice: the server then sends another `selected`. */
  selected?: string | null;
  className?: string;
}

interface Choice {
  specialty: string;
  treatment?: string;
  place?: string;
}

/** Models that show themselves while nobody has chosen, then the first one again. */
const PREVIEW: ModelName[] = ["brain", "eye", "kidney"];
const PREVIEW_SECONDS = 9;

/** Choose a specialty and see the organ, its treatments, the usual price in India and somebody to talk to. */
export function SpecialtyStage({ data, intro, selected: slug = null, className }: Props) {
  const t = useMessages("stage");
  const common = useMessages("common");
  const [choice, setChoice] = useState<Choice | null>(null);
  const organ = useRef<OrganHandle>(null);
  const { stage, host, dot, follow, drawing } = useLeader();

  const [preview, stopPreview] = usePreview(data.specialties, slug === null, stage);
  const current = data.specialties.find((s) => s.slug === slug) ?? preview;
  if (!current) return null;
  const own = choice?.specialty === slug ? choice : null;
  const treatment = current.treatments.find((x) => x.slug === own?.treatment) ?? current.treatments.find((x) => x.model === current.model) ?? current.treatments[0] ?? null;
  const model = (slug && treatment?.model) || current.model;
  const places = data.places[model] ?? [];
  const place = slug ? (places.find((p) => p.key === (own?.place ?? treatment?.place)) ?? null) : null;
  const about = place && treatment?.place !== place.key ? null : treatment;

  const choosePlace = (key: string) => {
    const fits = treatment?.place === key ? treatment : current.treatments.find((x) => x.model === model && x.place === key);
    setChoice({ specialty: current.slug, treatment: (fits ?? treatment)?.slug, place: key });
  };

  return (
    <Scene ref={stage} model={model} view={slug ? "overview" : "intro"} label={t.choose} onUse={stopPreview} className={className}>
      <div className="stage-body">
        {!slug && <div className="stage-intro">{intro}</div>}
        <div ref={host} className="stage-organ">
          <OrganView
            ref={organ}
            model={model}
            places={slug ? places : []}
            place={place?.key ?? null}
            onPlace={choosePlace}
            onAnchor={follow}
            label={fill(t.model, { name: current.name })}
          />
        </div>
        {drawing}
        <Controls model={model} organ={organ} />
        {place ? (
          <Callout dot={dot} title={place.title} text={place.text} href={about ? `/treatments/${about.slug}` : undefined} />
        ) : slug && treatment ? (
          <Callout title={treatment.name} text={treatment.summary} english href={`/treatments/${treatment.slug}`} />
        ) : (
          <Callout title={t.choose} text={t.invite} plain>
            <ArrowDownIcon className="bob mt-3 size-5 text-white" aria-hidden="true" />
          </Callout>
        )}
        <Dock specialties={data.specialties} selected={slug} shows={current.slug} />

        <p aria-live="polite" className="sr-only">{slug ? [current.name, place?.title].filter(Boolean).join(": ") : ""}</p>
        {slug && (
          <div key={`card-${current.slug}`} className="stage-card">
            <h1 className="stage-title display enter-words text-white!" style={fitting(current.name)}>
              <Words text={current.name} />
            </h1>
            <div className="stage-choices glass-light enter-sharp">
              <p lang={current.about.english ? "en" : undefined} className="stage-about mb-3 px-1 text-[0.9375rem] leading-snug text-white">{current.about.text}</p>
              <ul aria-label={t.treatments} className="stage-list">
                {current.treatments.map((x) => (
                  <li key={x.slug}>
                    <button type="button" aria-pressed={x === treatment} onClick={() => setChoice({ specialty: current.slug, treatment: x.slug })} onPointerEnter={() => prefetchModel(x.model)} className="stage-row">
                      <span className="stage-check">{x === treatment && <CheckIcon className="size-3" strokeWidth={3} aria-hidden="true" />}</span>
                      <span className="flex-1">{x.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {treatment && (
                <div className="stage-choices-end">
                  <SiteLink href={`/treatments/${treatment.slug}`} className="stage-button stage-button-white flex-auto">
                    {common.actions.details}
                    <span className="sr-only">: {treatment.name}</span>
                    <ArrowUpRightIcon className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                  </SiteLink>
                  <SiteLink href={`/compare?treatment=${treatment.slug}`} className="stage-button flex-auto">
                    {common.actions.compare}
                    <span className="sr-only">: {treatment.name}</span>
                  </SiteLink>
                </div>
              )}
            </div>
          </div>
        )}

        {slug && treatment && <PricePill treatment={treatment} />}
        <Doctors key={`doctors-${current.slug}`} doctors={current.doctors} zone={data.zone} specialty={slug ?? undefined} />
        <Wave heart={model === "heart"}>
          {slug && treatment && (
            <>
              {t.stay} <strong className="font-medium text-brand-700">{treatment.stay}</strong>
            </>
          )}
        </Wave>
      </div>
    </Scene>
  );
}

/** Which specialty the model shows on its own. It stops for good as soon as somebody uses the stage. */
function usePreview(specialties: StageSpecialty[], open: boolean, stage: React.RefObject<HTMLElement | null>) {
  const calm = useCalm();
  const [used, setUsed] = useState(false);
  const [step, setStep] = useState(0);
  const first = specialties[0];
  const order = [first, ...PREVIEW.map((model) => specialties.find((s) => s.model === model)), first].filter((s) => s !== undefined);
  const next = order[step + 1];
  const run = open && !used && !calm && next !== undefined;

  useEffect(() => {
    if (!run || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = true;
    let left = PREVIEW_SECONDS;
    const watch = new IntersectionObserver(([entry]) => (seen = entry?.isIntersecting ?? false), { threshold: 0.4 });
    if (stage.current) watch.observe(stage.current);
    const timer = setInterval(() => {
      if (!seen || document.hidden) return;
      left -= 1;
      if (left === 3) prefetchModel(next.model);
      if (left <= 0) setStep((s) => s + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
      watch.disconnect();
    };
  }, [run, next, stage]);
  return [order[Math.min(step, order.length - 1)], () => setUsed(true)] as const;
}

function Dock({ specialties, selected, shows }: { specialties: StageSpecialty[]; selected: string | null; shows: string }) {
  const t = useMessages("stage");
  const list = useRef<HTMLUListElement>(null);

  // A light follows the chosen specialty, which also moves into view on phones
  useEffect(() => {
    const row = list.current, item = row?.querySelector<HTMLElement>("[data-chosen]");
    if (!row) return;
    const place = () => {
      row.style.setProperty("--mark", item ? "1" : "0");
      if (!item) return;
      row.style.setProperty("--mark-x", `${item.offsetLeft}px`);
      row.style.setProperty("--mark-w", `${item.offsetWidth}px`);
    };
    place();
    if (item && row.scrollWidth > row.clientWidth) row.scrollTo({ left: item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2, behavior: "smooth" });
    const size = new ResizeObserver(place);
    size.observe(row);
    return () => size.disconnect();
  }, [selected]);

  return (
    <div className="stage-dock">
      <ul ref={list} aria-label={t.choose} className="stage-dock-list">
        {specialties.map((s) => {
          const chosen = s.slug === selected;
          return (
            <li key={s.slug} data-chosen={chosen || undefined} data-shows={(!selected && s.slug === shows) || undefined}>
              <SiteLink
                href={`/treatments?specialty=${s.slug}`}
                scroll={false}
                aria-current={chosen ? "true" : undefined}
                id={`choose-${s.slug}`}
                className={cn("dock-item", chosen && "dock-item-chosen")}
                onPointerEnter={() => prefetchModel(s.model)}
                onFocus={() => prefetchModel(s.model)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={picture(s.model, "icon")} alt="" width={56} height={56} fetchPriority="low" className="dock-picture" />
                <span className="dock-name">{s.short}</span>
              </SiteLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
