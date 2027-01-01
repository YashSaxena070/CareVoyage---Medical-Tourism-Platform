import type { ModelName } from "./atlas";

/** What the 3D stage needs to know. Everything is already written in the visitor's language and currency. */
export interface StageTreatment {
  slug: string;
  name: string;
  /** Written in English in the catalogue. */
  summary: string;
  /** A market estimate for India, never a quotation. */
  price: string | null;
  stay: string;
  model: ModelName;
  place: string | null;
}

export interface StageDoctor {
  slug: string;
  name: string;
  headline: string;
  hospital: string;
  next: string | null;
  demo: boolean;
}

export interface StageSpecialty {
  slug: string;
  name: string;
  /** For the narrow places below the pictures. */
  short: string;
  /** English for specialties that were added later. */
  about: { text: string; english: boolean };
  model: ModelName;
  treatments: StageTreatment[];
  doctors: StageDoctor[];
}

export interface StagePlace {
  key: string;
  title: string;
  text: string;
}

export interface StageData {
  specialties: StageSpecialty[];
  places: Partial<Record<ModelName, StagePlace[]>>;
  /** The time zone of the chosen country, until the browser names its own. */
  zone: string;
}
