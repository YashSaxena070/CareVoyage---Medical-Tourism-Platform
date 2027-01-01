import { SearchXIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { fill } from "@/i18n/text";
import { getDictionary } from "@/lib/server/request";
import { Bubble } from "./decor";
import { SiteLink } from "./site-link";

/** Filters can be removed. Where nothing is published yet, a person helps. */
export async function NoResults({ reset }: { reset?: string }) {
  const { common: t } = await getDictionary();
  return (
    <div className="sheet rounded-[2rem] px-6 py-16 text-center">
      {reset && (
        <Bubble className="mx-auto mb-5">
          <SearchXIcon />
        </Bubble>
      )}
      <p className="text-xl font-medium text-ink-950">{reset ? t.empty.title : t.empty.nothingYet}</p>
      <p className="mt-1 text-slate">{reset ? t.empty.text : t.empty.askUs}</p>
      <Button asChild variant={reset ? "outline" : "default"} className="mt-6">
        <SiteLink href={reset ?? "/consultation"}>{reset ? t.empty.reset : t.actions.consultation}</SiteLink>
      </Button>
    </div>
  );
}

/** Links to the pages of a list and keeps the filters. */
export async function Pages({ page, total, path, params }: { page: number; total: number; path: string; params: Record<string, string | undefined> }) {
  if (total <= 1) return null;
  const { common: t } = await getDictionary();
  const href = (target: number) => {
    const query = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1] && e[0] !== "page"));
    if (target > 0) query.set("page", String(target + 1));
    const text = query.toString();
    return path + (text ? `?${text}` : "");
  };
  const link = (target: number, label: string): ReactNode =>
    target < 0 || target >= total ? (
      <Button variant="outline" disabled>
        {label}
      </Button>
    ) : (
      <Button asChild variant="outline">
        <SiteLink href={href(target)}>{label}</SiteLink>
      </Button>
    );
  return (
    <nav aria-label={fill(t.pages.position, { page: page + 1, total })} className="mt-12 flex items-center justify-center gap-5 text-sm">
      {link(page - 1, t.pages.previous)}
      <span className="text-slate">{fill(t.pages.position, { page: page + 1, total })}</span>
      {link(page + 1, t.pages.next)}
    </nav>
  );
}

/** Turns "?page=2" into the page number of the API, which starts at 0. */
export const pageOf = (value: string | string[] | undefined) => Math.max(0, (Number.parseInt(String(value ?? "1"), 10) || 1) - 1);
export const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
