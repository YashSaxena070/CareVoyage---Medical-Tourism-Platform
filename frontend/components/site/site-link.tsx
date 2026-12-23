"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { useLocale } from "@/i18n/client";
import { localePath, splitPath } from "@/i18n/config";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/** A link to a page of the public website that keeps the visitor's language. */
export function SiteLink({ href, ...props }: Props) {
  return <Link href={localePath(useLocale(), href)} {...props} />;
}

/** The current path without a language, the same on the server and in the browser. */
export const useSitePath = () => splitPath(usePathname()).path;
