"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocale } from "@/i18n/client";
import { number } from "@/lib/format";
import { measureResting } from "./resting";

const KEY = "cv_calm";
const listeners = new Set<() => void>();
const calmNow = () => document.documentElement.hasAttribute("data-calm");

/** Stops or starts everything that moves on its own. The choice stays for the visit. */
export function setCalm(calm: boolean) {
  document.documentElement.toggleAttribute("data-calm", calm);
  try {
    if (calm) sessionStorage.setItem(KEY, "1");
    else sessionStorage.removeItem(KEY);
  } catch {
    // Private windows may refuse to store anything
  }
  for (const listener of listeners) listener();
}

export const useCalm = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    calmNow,
    () => false,
  );

/**
 * Watches the whole page once: shows elements with `data-reveal` when they come into view and lets elements with
 * `data-tilt` lean towards the pointer. The rules are in `app/styles/motion.css`.
 */
export function Motion() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY)) setCalm(true);
    } catch {
      // See above
    }
    const seen = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          // Whoever jumps down the page finds everything above in place. Parts of a resting section have no size yet.
          if (!isIntersecting && (boundingClientRect.bottom > 0 || !boundingClientRect.width)) continue;
          target.setAttribute("data-shown", "");
          seen.unobserve(target);
        }
      },
      { rootMargin: "0px 0px -9% 0px", threshold: 0.01 },
    );
    const resting = measureResting();
    const watch = (node: ParentNode & Node) => {
      resting.add(node);
      if (node instanceof Element && node.matches("[data-reveal]:not([data-shown])")) seen.observe(node);
      for (const element of node.querySelectorAll("[data-reveal]:not([data-shown])")) seen.observe(element);
    };
    watch(document.body);
    const added = new MutationObserver((changes) => {
      for (const change of changes) for (const node of change.addedNodes) if (node instanceof Element) watch(node);
    });
    added.observe(document.body, { childList: true, subtree: true });

    let near: HTMLElement | null = null;
    let frame = 0;
    const leave = () => {
      near?.removeAttribute("data-near");
      for (const name of ["--lean-x", "--lean-y"]) near?.style.removeProperty(name);
      near = null;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tilt]") : null;
      if (target !== near) leave();
      if (!target) return;
      near = target;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = target.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
        target.setAttribute("data-near", "");
        target.style.setProperty("--light-x", `${(x * 100).toFixed(1)}%`);
        target.style.setProperty("--light-y", `${(y * 100).toFixed(1)}%`);
        target.style.setProperty("--lean-x", ((x - 0.5) * 2).toFixed(3));
        target.style.setProperty("--lean-y", ((y - 0.5) * 2).toFixed(3));
      });
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      seen.disconnect();
      added.disconnect();
      resting.stop();
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, []);
  return null;
}

/** Counts up to a number when it comes into view. The page itself always contains the final number. */
export function CountUp({ value }: { value: number }) {
  const locale = useLocale();
  const place = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const element = place.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches || element.getBoundingClientRect().top < window.innerHeight) return;
    let frame = 0;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      seen.disconnect();
      const start = performance.now(), length = 1400;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / length);
        setShown(Math.round(value * (1 - (1 - t) ** 4)));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    seen.observe(element);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return (
    <span ref={place}>
      <span aria-hidden="true" className="tabular-nums">{number(shown, locale)}</span>
      <span className="sr-only">{number(value, locale)}</span>
    </span>
  );
}
