import type { CSSProperties } from "react";

const fit = (value: number) => ({ "--fit": Math.min(1, value).toFixed(2) }) as CSSProperties;

/** Titles with a very long word get smaller letters, so that they never run over the model. */
export const fitting = (text: string, letters = 14) => fit(letters / Math.max(...text.split(/[\s-]+/).map((word) => word.length)));

/** Whole sentences need more lines in some languages. Letters that are a little smaller give them the same area. */
export const fittingSentence = (text: string, letters = 68) => fit(Math.sqrt(letters / text.length));
