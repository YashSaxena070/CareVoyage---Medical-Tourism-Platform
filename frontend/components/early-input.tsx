"use client";

import { useEffect } from "react";
import { passOnEarlyInput } from "@/lib/early-input";

/** Stands at the end of the page, so everything before it has started when this runs. */
export function EarlyInput() {
  useEffect(passOnEarlyInput, []);
  return null;
}
