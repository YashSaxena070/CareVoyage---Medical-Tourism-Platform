"use client";

import { useRef, useState, type ReactNode } from "react";
import { Words } from "@/components/site/words";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { OrganView, type OrganHandle } from "./organ-view";
import { fitting } from "./fitting";
import { Callout, Controls, Doctors, PricePill, Scene, useLeader, Wave } from "./stage-parts";
import type { StageDoctor, StagePlace, StageTreatment } from "./stage-types";

interface Props {
  treatment: StageTreatment;
  specialty: { slug: string; name: string };
  places: StagePlace[];
  doctors: StageDoctor[];
  zone: string;
  /** What stands above and below the title. */
  above: ReactNode;
  children: ReactNode;
}

/** The stage of one treatment: its place on the model is lit up, and the other places can be explored too. */
export function TreatmentStage({ treatment, specialty, places, doctors, zone, above, children }: Props) {
  const t = useMessages("stage");
  const [chosen, setChosen] = useState(treatment.place);
  const organ = useRef<OrganHandle>(null);
  const { stage, host, dot, follow, drawing } = useLeader();
  const place = places.find((p) => p.key === chosen);
  return (
    <Scene ref={stage} model={treatment.model} className="stage-single" label={treatment.name}>
      <div className="stage-body">
        <div className="stage-card">
          {above}
          <h1 className="stage-title display enter-words text-white!" style={fitting(treatment.name)}>
            <Words text={treatment.name} />
          </h1>
          {children}
        </div>
        <div ref={host} className="stage-organ">
          <OrganView ref={organ} model={treatment.model} places={places} place={place?.key ?? null} onPlace={setChosen} onAnchor={follow} label={fill(t.model, { name: specialty.name })} />
        </div>
        {drawing}
        <Controls model={treatment.model} organ={organ} />
        <p aria-live="polite" className="sr-only">{place && place.key !== treatment.place ? place.title : ""}</p>
        {place && <Callout dot={dot} title={place.title} text={place.text} />}
        <PricePill treatment={treatment} />
        <Doctors doctors={doctors} zone={zone} specialty={specialty.slug} />
        <Wave heart={treatment.model === "heart"}>
          {t.stay} <strong className="font-medium text-brand-700">{treatment.stay}</strong>
        </Wave>
      </div>
    </Scene>
  );
}
