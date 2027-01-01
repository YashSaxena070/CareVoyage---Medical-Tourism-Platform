import type { Dictionary } from "./en";

type Catalogue = Dictionary["catalogue"];

/** The name in the visitor's language, or the English one for a treatment that was added later. */
export const treatmentName = (catalogue: Catalogue, slug: string, english: string) => (catalogue.treatments as Record<string, string | undefined>)[slug] ?? english;
export const specialtyName = (catalogue: Catalogue, slug: string, english: string) => (catalogue.specialties as Record<string, string | undefined>)[slug] ?? english;

const JOINTS = /(Adipositas|Bandscheiben|Brustkrebs|Datenschutz|Erfahrungs|Gallenblasen|Gastro|Herzklappen|Kinderwunsch|Knochenmark|Nieren|Nutzungs|Organ|Wirbelsäulen|Zahn|(?<=[a-zäöü])trans)(?=[a-zäöü]{5,})/g;

/** Marks where long German words may break, for headings and cards that can be narrow. The marks are only visible at the end of a line. */
export const soft = (text: string) => text.replace(JOINTS, "$1\u00ad");

/** "in the United States": the country as part of a sentence. */
export const placeName = (common: Dictionary["common"], code: string) => common.places[code as keyof typeof common.places] ?? common.places.other;

/** Exchange rates name their provider. The value for a missing connection has no name, only this description. */
export const rateSource = (common: Dictionary["common"], provider: string) => (provider.startsWith("Built-in") ? common.price.builtInRate : provider);

/** Makes a phrase fit for the start of a line. */
export const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
