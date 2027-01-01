"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import type { ReactNode } from "react";
import { setCalm, useCalm } from "@/components/site/motion";
import { useMessages } from "@/i18n/client";
import { OrganView } from "./organ-view";
import { Scene, Wave } from "./stage-parts";

/** The start of the home page: the first words and a beating heart, nothing else. Specialties open on the page of treatments. */
export function HeartStage({ children }: { children: ReactNode }) {
  const t = useMessages("stage");
  const calm = useCalm();
  return (
    <Scene model="heart" view="intro" className="stage-home">
      <div className="stage-body">
        <div className="stage-intro">{children}</div>
        <Wave heart />
        <div aria-hidden="true" className="stage-organ">
          <OrganView model="heart" />
        </div>
        <button
          type="button"
          aria-label={calm ? t.play : t.pause}
          onClick={() => setCalm(!calm)}
          className="stage-pause grid size-10 place-items-center rounded-full border border-white/35 text-white outline-none transition-colors hover:bg-white hover:text-ink-950 focus-visible:ring-3 focus-visible:ring-white/70"
        >
          {calm ? <PlayIcon className="size-4 fill-current" aria-hidden="true" /> : <PauseIcon className="size-4 fill-current" aria-hidden="true" />}
        </button>
      </div>
    </Scene>
  );
}
