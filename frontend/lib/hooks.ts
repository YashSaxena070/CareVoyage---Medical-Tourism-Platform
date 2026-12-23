"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** A value that only the browser knows. The server and the first render use the fallback, so both show the same. */
export const useBrowserValue = <T extends string | number | boolean>(read: () => T, fallback: T) => useSyncExternalStore(never, read, () => fallback);

export const useTimeZone = (fallback = "UTC") => useBrowserValue(() => Intl.DateTimeFormat().resolvedOptions().timeZone, fallback);
