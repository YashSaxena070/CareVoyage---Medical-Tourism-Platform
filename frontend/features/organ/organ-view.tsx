"use client";

import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import { useCalm } from "@/components/site/motion";
import { cn } from "@/lib/utils";
import { MODELS, MOODS, picture, type ModelName } from "./atlas";
import type { OrganRenderer } from "./renderer";

export interface OrganHandle {
  turn: (step: number) => void;
}

/** A place of the model in the picture, in pixels from the top left corner of the view. */
export interface Anchor {
  x: number;
  y: number;
  front: number;
}

interface Props {
  model: ModelName;
  /** The places a visitor can choose, with their names. */
  places?: { key: string; title: string }[];
  place?: string | null;
  onPlace?: (key: string) => void;
  /** Runs after every picture with the position of the chosen place. */
  onAnchor?: (anchor: Anchor | null) => void;
  className?: string;
  label?: string;
  ref?: Ref<OrganHandle>;
}

const LIGHT = "#ffb3de";
/** A place in the still picture, which is a square in the middle of the view. */
const across = (share: number) => `calc(50cqw + ${(share - 0.5).toFixed(4)} * var(--side))`;
const down = (share: number) => `calc(50cqh + ${(share - 0.5).toFixed(4)} * var(--side))`;

/** The styles of the page decide how large the still picture is. The model follows it, so that one lies exactly over the other. */
function fit(renderer: OrganRenderer, box: HTMLElement) {
  const picture = box.querySelector("img");
  if (picture) renderer.fit(picture.clientWidth / Math.min(box.clientWidth, box.clientHeight));
}

const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Waits until the browser shows one picture after the other without a break. Until then it is busy with the page itself, and
 * the page would stand still while a 3D view starts.
 */
const smooth = () =>
  new Promise<void>((next) => {
    const end = performance.now() + 1500;
    let last = 0, calm = 0;
    const step = (now: number) => {
      calm = now - last < 34 ? calm + 1 : 0;
      last = now;
      if (calm > 3 || now > end) next();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

/** Loads a model early, for example when the pointer comes near its button. */
export function prefetchModel(model: ModelName) {
  if (!savesData()) void fetch(`/organs/${MODELS[model].file}`, { priority: "low" }).catch(() => {});
}

/**
 * A 3D model with places that can be chosen. The server sends a still picture with the same view, which stays wherever
 * WebGL is missing. Dragging turns the model.
 */
export function OrganView({ model, places = [], place = null, onPlace, onAnchor, className, label, ref }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<OrganRenderer | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const latest = useRef({ model, place, onAnchor });
  const shown = useRef<ModelName | null>(null);
  /** The model that the canvas shows. Until then the still picture is visible. */
  const [drawn, setDrawn] = useState<ModelName | null>(null);
  const [ready, setReady] = useState(false);
  const calm = useCalm();

  useEffect(() => {
    latest.current = { model, place, onAnchor };
  });
  useImperativeHandle(ref, () => ({ turn: (step) => view.current?.nudge(step) }), []);

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    // With `data-still` the page hides the buttons for turning
    box.toggleAttribute("data-still", savesData());
    if (savesData()) return;
    const undo: (() => void)[] = [];
    let gone = false;
    const follow = () => {
      const { model: name, place: chosen, onAnchor: tell } = latest.current;
      const renderer = view.current;
      if (!renderer) return;
      const spot = chosen ? MODELS[name].spots[chosen] : undefined;
      // This one measures the page, so it comes before anything moves
      tell?.(spot ? renderer.place(spot.at, spot.normal) : null);
      for (const [key, button] of buttons.current) {
        const other = MODELS[name].spots[key];
        if (!other) continue;
        const { x, y, front } = renderer.place(other.at, other.normal);
        button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        button.dataset.hidden = String(front < -0.05 && key !== chosen);
      }
    };
    const lost = () => {
      box.toggleAttribute("data-still", true);
      setDrawn((shown.current = null));
      latest.current.onAnchor?.(null);
      for (const button of buttons.current.values()) button.style.transform = "";
    };
    prefetchModel(latest.current.model);
    void Promise.all([import("./renderer"), smooth()])
      .then(([{ OrganRenderer }]) => {
        if (gone) return;
        const canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        const renderer = new OrganRenderer(canvas, { still: lessMotion(), onFrame: follow, onLost: lost, grains: window.innerWidth < 700 ? 3000 : 6000 });
        box.prepend(canvas);
        view.current = renderer;
        const size = new ResizeObserver(() => renderer.resize(box.clientWidth, box.clientHeight));
        size.observe(box);
        const seen = new IntersectionObserver(([entry]) => renderer.setVisible(entry?.isIntersecting ?? false), { rootMargin: "120px" });
        seen.observe(box);
        undo.push(() => size.disconnect(), () => seen.disconnect(), () => renderer.destroy(), () => canvas.remove());
        renderer.resize(box.clientWidth, box.clientHeight);
        setReady(true);
      })
      // Without a graphics card the still pictures do the same job
      .catch(() => box.toggleAttribute("data-still", true));
    return () => {
      gone = true;
      view.current = null;
      for (const run of undo) run();
      setReady(false);
      lost();
    };
  }, []);

  useEffect(() => {
    const renderer = view.current, box = host.current;
    if (!ready || !renderer || !box) return;
    const stop = new AbortController();
    void import("./model")
      .then(({ load }) => Promise.all([load(`/organs/${MODELS[model].file}`, stop.signal), renderer.prepared()]))
      .then(([loaded]) => {
        if (stop.signal.aborted || view.current !== renderer) return;
        // The first model lies exactly over the still picture, later ones form out of the one before
        fit(renderer, box);
        renderer.show(loaded, MOODS[model], shown.current === null);
        setDrawn((shown.current = model));
        box.toggleAttribute("data-still", false);
      })
      // The model did not arrive, or the graphics card has stopped: the still picture of the new model is already there
      .catch(() => {
        if (stop.signal.aborted) return;
        setDrawn((shown.current = null));
        box.toggleAttribute("data-still", true);
      });
    return () => stop.abort();
  }, [model, ready]);

  useEffect(() => {
    const renderer = view.current, box = host.current, still = box?.querySelector("img");
    // While the next model loads, the still picture already belongs to that one
    if (!renderer || !box || !still || drawn !== model) return;
    const size = new ResizeObserver(() => fit(renderer, box));
    size.observe(box);
    size.observe(still);
    return () => size.disconnect();
  }, [drawn, model]);
  useEffect(() => {
    if (drawn === model && view.current) focus(view.current, model, place);
  }, [drawn, model, place]);
  useEffect(() => view.current?.pause(calm), [calm, ready]);

  return (
    <div ref={host} role="group" aria-label={label} className={cn("organ", className)} data-live={drawn !== null}>
      {/* The still picture is already as small as it can be */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={model} src={picture(model, "poster")} alt="" width={960} height={960} fetchPriority="high" decoding="async" className="organ-picture" />
      {places.map(({ key, title }) => {
        const spot = MODELS[model].spots[key];
        if (!spot) return null;
        return (
          <button
            key={`${model}-${key}`}
            ref={(element) => {
              if (element) buttons.current.set(key, element);
              else buttons.current.delete(key);
            }}
            type="button"
            aria-pressed={place === key}
            onClick={() => onPlace?.(key)}
            data-hidden={spot.front < -0.05}
            className="organ-place"
            style={{ "--x": across(spot.x), "--y": down(spot.y) } as CSSProperties}
          >
            <span aria-hidden="true" className="organ-dot" />
            <span className="organ-name">{title}</span>
          </button>
        );
      })}
    </div>
  );
}

function focus(renderer: OrganRenderer, model: ModelName, place: string | null) {
  const spot = place ? MODELS[model].spots[place] : undefined;
  renderer.focus(spot ? { at: spot.at, normal: spot.normal, color: LIGHT } : null);
}
