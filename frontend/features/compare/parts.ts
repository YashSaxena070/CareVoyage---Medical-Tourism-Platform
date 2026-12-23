import type { Comparison, CostRange } from "@/types/api";

export const PART_CODES = ["TREATMENT", "FLIGHTS", "VISA", "STAY", "AGENCY_FEE"] as const;
export type PartCode = (typeof PART_CODES)[number];

/** Fixed colours: a part keeps its colour in every chart. */
export const PART_COLORS: Record<PartCode, string> = {
  TREATMENT: "var(--chart-1)",
  FLIGHTS: "var(--chart-2)",
  VISA: "var(--chart-3)",
  STAY: "var(--chart-4)",
  AGENCY_FEE: "var(--chart-5)",
};

export interface Part {
  code: PartCode;
  range: CostRange;
  minCount: number | null;
  maxCount: number | null;
}

/** The middle of a range, which the backend also uses for the typical difference. */
export const typical = (range: CostRange) => (range.min + range.max) / 2;

/** Treatment first, then the extras in a fixed order. */
export function partsOf(comparison: Comparison): Part[] {
  if (!comparison.indiaTreatment) return [];
  const treatment: Part = { code: "TREATMENT", range: comparison.indiaTreatment, minCount: null, maxCount: null };
  const extras = comparison.extras
    .filter((e): e is typeof e & { code: PartCode } => PART_CODES.includes(e.code as PartCode))
    .map(({ code, range, minCount, maxCount }) => ({ code, range, minCount, maxCount }));
  return [treatment, ...extras].sort((a, b) => PART_CODES.indexOf(a.code) - PART_CODES.indexOf(b.code));
}
