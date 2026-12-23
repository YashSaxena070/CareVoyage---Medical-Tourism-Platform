import "server-only";
import type { Metadata } from "next";
import type { Dictionary } from "@/i18n/en";
import { getDictionary } from "./request";

/** Pages behind the sign-in have a title in the language of the reader and nothing for search engines. */
export const privateTitle = (title: (dictionary: Dictionary) => string) => async (): Promise<Metadata> => ({ title: title(await getDictionary()) });
