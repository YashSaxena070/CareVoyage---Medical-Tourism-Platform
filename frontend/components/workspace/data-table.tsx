"use client";

import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import type { SelectOption } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useApi, type Params } from "@/hooks/use-api";
import { useUrlState } from "@/hooks/use-url-state";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { cn } from "@/lib/utils";
import type { PageResponse } from "@/types/api";
import { Empty, Loaded } from "./state";

export interface Column<T> {
  head: string;
  cell: (row: T) => ReactNode;
  /** Numbers end at the same line. */
  end?: boolean;
  className?: string;
}

interface TableProps<T> {
  label: string;
  rows: T[];
  columns: Column<T>[];
  rowKey?: (row: T) => string;
  /** Makes the whole row a link. Its text is the first column. */
  href?: (row: T) => string;
  empty?: ReactNode;
}

/** Two lines in one cell: what it is, and what belongs to it. */
export const Stacked = ({ main, sub }: { main: ReactNode; sub?: ReactNode }) => (
  <span className="block min-w-0">
    {main}
    {sub && <span className="mt-0.5 block font-normal text-slate">{sub}</span>}
  </span>
);

/** A table that becomes a list of cards on a phone. */
export function DataTable<T>({ label, rows, columns, rowKey = (row) => (row as { id: string }).id, href, empty }: TableProps<T>) {
  if (rows.length === 0) return typeof empty === "string" || empty === undefined ? <Empty title={empty} /> : empty;
  return (
    <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
      <table role="table" aria-label={label} className="w-full text-sm max-md:block">
        <thead className="max-md:sr-only">
          <tr role="row" className="border-b border-line bg-mist">
            {columns.map((c) => (
              <th key={c.head} role="columnheader" scope="col" className={cn("px-4 py-3 text-start font-medium whitespace-nowrap text-slate first:ps-6 last:pe-6", c.end && "text-end")}>
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="divide-y divide-line max-md:block">
          {rows.map((row) => (
            <tr key={rowKey(row)} role="row" className={cn("group relative max-md:block max-md:px-5 max-md:py-4", href && "transition-colors hover:bg-mist")}>
              {columns.map((c, i) => (
                <td
                  key={c.head}
                  role="cell"
                  data-label={c.head}
                  className={cn(
                    "px-4 py-3.5 align-top md:first:ps-6 md:last:pe-6",
                    "max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-6 max-md:px-0 max-md:py-1",
                    i > 0 && "max-md:text-end max-md:before:shrink-0 max-md:before:text-slate max-md:before:content-[attr(data-label)]",
                    c.end && "tabular-nums md:text-end",
                    c.className,
                  )}
                >
                  {i === 0 && href ? (
                    <Link href={href(row)} className="font-semibold text-navy-950 outline-none group-hover:text-teal-700 after:absolute after:inset-0 focus-visible:after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
                      {c.cell(row)}
                    </Link>
                  ) : (
                    c.cell(row)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Controls inside a row that is a link must lie above that link. */
export const RowActions = ({ children }: { children: ReactNode }) => <div className="relative z-10 flex flex-wrap justify-end gap-2">{children}</div>;

export function Pager({ page, onPage }: { page: PageResponse<unknown>; onPage: (page: number) => void }) {
  const t = useMessages("workspace");
  const common = useMessages("common");
  if (page.totalPages <= 1) return null;
  const from = page.page * page.size + 1;
  return (
    <nav aria-label={fill(common.pages.position, { page: page.page + 1, total: page.totalPages })} className="mt-4 flex items-center justify-between gap-4">
      <p className="text-sm text-slate tabular-nums">{fill(t.state.position, { from, to: from + page.items.length - 1, total: page.totalItems })}</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page.page === 0} onClick={() => onPage(page.page - 1)}>
          <ChevronLeftIcon className="rtl:rotate-180" aria-hidden="true" />
          {common.pages.previous}
        </Button>
        <Button variant="outline" size="sm" disabled={page.page >= page.totalPages - 1} onClick={() => onPage(page.page + 1)}>
          {common.pages.next}
          <ChevronRightIcon className="rtl:rotate-180" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

interface ChoiceFilter {
  name: string;
  label: string;
  date?: false;
  /** The choice that switches the filter off. */
  all: string;
  options: SelectOption[];
}

interface DateFilter {
  name: string;
  label: string;
  date: true;
  max?: string;
  /** The day that applies while nothing is chosen. */
  fallback?: string;
}

export type Filter = ChoiceFilter | DateFilter;

/** A day that is typed digit by digit is used as soon as it is complete. */
function DateControl({ id, value, max, onChange }: { id: string; value: string; max?: string; onChange: (day: string) => void }) {
  const [text, setText] = useState(value);
  const [applied, setApplied] = useState(value);
  if (applied !== value) {
    setApplied(value);
    setText(value);
  }
  return (
    <Input
      id={id}
      type="date"
      max={max}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        if (/^20\d\d-/.test(e.target.value)) onChange(e.target.value);
      }}
      onBlur={() => {
        if (!text && value) onChange("");
      }}
    />
  );
}

export function Filters({ search, filters = [] }: { search?: string; filters?: Filter[] }) {
  const common = useMessages("common");
  const url = useUrlState();
  const id = useId();
  const [text, setText] = useState(url.get("q"));
  if (!search && filters.length === 0) return null;
  return (
    <form
      role="search"
      className="mb-5 flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        url.set({ q: text.trim() });
      }}
    >
      {search && (
        <div className="relative w-full sm:w-72">
          <label htmlFor={`${id}q`} className="mb-1.5 block text-sm font-medium">
            {common.search}
          </label>
          <SearchIcon className="pointer-events-none absolute start-3 bottom-3 size-4 text-slate" aria-hidden="true" />
          <Input
            id={`${id}q`}
            type="search"
            className="ps-9"
            placeholder={search}
            maxLength={80}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (!e.target.value) url.set({ q: "" });
            }}
            onBlur={() => text.trim() !== url.get("q") && url.set({ q: text.trim() })}
          />
        </div>
      )}
      {filters.map((f) => (
        <div key={f.name} className="min-w-40">
          <label htmlFor={id + f.name} className="mb-1.5 block text-sm font-medium">
            {f.label}
          </label>
          {f.date ? (
            <DateControl id={id + f.name} value={url.get(f.name) || (f.fallback ?? "")} max={f.max} onChange={(day) => url.set({ [f.name]: day })} />
          ) : (
            <NativeSelect id={id + f.name} className="w-full" value={url.get(f.name)} onChange={(e) => url.set({ [f.name]: e.target.value })}>
              <NativeSelectOption value="">{f.all}</NativeSelectOption>
              {f.options.map((o) => (
                <NativeSelectOption key={o.value} value={o.value}>
                  {o.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </div>
      ))}
    </form>
  );
}

interface ListProps {
  /** An address that answers with one page of results. */
  path: string;
  search?: string;
  filters?: Filter[];
  /** Sent with every request. */
  fixed?: Params;
  size?: number;
}

/** A complete list: search, filters, results and pages. Its state is part of the address. */
export function ApiList<T>({ path, search, filters, fixed, size = 20, children }: ListProps & { children: (rows: T[]) => ReactNode }) {
  const url = useUrlState();
  const params: Params = { size, page: Number(url.get("page")) || 0, ...fixed };
  if (search) params.q = url.get("q");
  for (const f of filters ?? []) params[f.name] = url.get(f.name);
  const query = useApi<PageResponse<T>>(path, { params });
  return (
    <>
      <Filters search={search} filters={filters} />
      <Loaded query={query}>
        {(page) => (
          <>
            {children(page.items)}
            <Pager page={page} onPage={(n) => url.set({ page: n ? String(n) : "" })} />
          </>
        )}
      </Loaded>
    </>
  );
}

/** The same with its results in a table. */
export function ApiTable<T>({ path, search, filters, fixed, size, ...table }: ListProps & Omit<TableProps<T>, "rows">) {
  return <ApiList<T> {...{ path, search, filters, fixed, size }}>{(rows) => <DataTable rows={rows} {...table} />}</ApiList>;
}
