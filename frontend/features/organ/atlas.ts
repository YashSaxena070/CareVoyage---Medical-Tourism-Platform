import type { Point } from "./model";
import index from "./models.json";
import moods from "./moods.json";
import type { Mood } from "./renderer";

export type ModelName = keyof typeof index;

export interface Spot {
  at: Point;
  normal: Point;
  /** Where the place is in the still picture, as a share of its width and height. */
  x: number;
  y: number;
  front: number;
}

interface Files {
  /** The packed model and its pictures, below `/organs`. */
  file: string;
  poster: string;
  thumb: string;
  icon: string;
  /** How far the model reaches to the side when somebody turns it around, as a share of the picture's width. */
  reach: number;
  spots: Record<string, Spot>;
}

/** Written by `npm run organs`. */
export const MODELS = index as unknown as Record<ModelName, Files>;
export const MOODS = moods as unknown as Record<ModelName, Mood>;

const SPECIALTIES: Record<string, ModelName> = {
  cardiology: "heart",
  orthopedics: "knee",
  oncology: "cell",
  neurology: "brain",
  dental: "tooth",
  "cosmetic-plastic-surgery": "skin",
  fertility: "embryo",
  ophthalmology: "eye",
  gastroenterology: "digestion",
  "organ-transplantation": "kidney",
  "spine-surgery": "spine",
  "bariatric-surgery": "stomach",
};

/** The place in the body that a treatment is about. Treatments that are missing here still appear in every list. */
const TREATMENTS: Record<string, { place: string; model?: ModelName }> = {
  "coronary-artery-bypass-surgery": { place: "arteries" },
  "coronary-angioplasty": { place: "arteries" },
  "heart-valve-replacement": { place: "valves" },
  "total-hip-replacement": { place: "joint", model: "hip" },
  "total-knee-replacement": { place: "cartilage" },
  "acl-reconstruction": { place: "ligament" },
  "bone-marrow-transplant": { place: "nucleus" },
  "breast-cancer-surgery": { place: "receptor" },
  "brain-tumour-surgery": { place: "cortex" },
  "deep-brain-stimulation": { place: "deep" },
  "dental-implants": { place: "implant" },
  "full-mouth-rehabilitation": { place: "crown" },
  "hair-transplant": { place: "root" },
  "ivf-cycle": { place: "embryo" },
  "cataract-surgery": { place: "lens" },
  "lasik-eye-surgery": { place: "cornea" },
  "colorectal-surgery": { place: "colon" },
  "gallbladder-removal": { place: "gallbladder" },
  "liver-transplant": { place: "liver", model: "liver" },
  "kidney-transplant": { place: "kidney" },
  microdiscectomy: { place: "disc" },
  "spinal-fusion": { place: "vertebra" },
  "sleeve-gastrectomy": { place: "sleeve" },
};

/** Specialties that somebody adds later get the double helix. */
export const modelOf = (specialty: string, treatment?: string): ModelName => (treatment ? TREATMENTS[treatment]?.model : undefined) ?? SPECIALTIES[specialty] ?? "dna";
export const placeOf = (treatment: string) => TREATMENTS[treatment]?.place ?? null;
export const picture = (model: ModelName, size: "poster" | "thumb" | "icon" = "thumb") => `/organs/${MODELS[model][size]}`;
