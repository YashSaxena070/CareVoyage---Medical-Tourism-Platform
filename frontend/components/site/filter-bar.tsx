"use client";

import { ChevronDownIcon, SearchIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export interface FilterSelect {
  name: string;
  label: string;
  all: string;
  options: { value: string; label: string }[];
}

const FIELD = "relative block min-w-0 rounded-full px-6 py-2.5 transition-colors hover:bg-brand-50 focus-within:bg-brand-50 focus-within:ring-2 focus-within:ring-brand-500";
const CONTROL = "mt-0.5 block h-6 w-full min-w-0 appearance-none truncate border-0 bg-transparent p-0 text-base font-medium text-ink-950 outline-none placeholder:font-normal placeholder:text-slate";

/** Filters live in the address, so a filtered list can be shared and the back button works. Without scripts it is a normal form. */
export function FilterBar({ search, selects, submit, className }: { search: { label: string; placeholder: string }; selects: FilterSelect[]; submit: string; className?: string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const update = (name: string, value: string) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    const query = next.toString();
    startTransition(() => router.replace(pathname + (query ? `?${query}` : ""), { scroll: false }));
  };

  return (
    <form
      role="search"
      aria-label={search.label}
      className={cn("sheet enter mt-9 grid gap-1 rounded-[2.25rem] p-2 shadow-float sm:grid-cols-2 lg:flex lg:items-center lg:rounded-full", className)}
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        update("q", text.trim());
      }}
    >
      <label className={cn(FIELD, "lg:flex-[1.5]", selects.length % 2 === 0 && "sm:max-lg:col-span-2")}>
        <span className="block text-xs text-slate">{search.label}</span>
        <input
          name="q"
          type="search"
          maxLength={80}
          placeholder={search.placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => update("q", e.target.value.trim()), 350);
          }}
          className={CONTROL}
        />
      </label>
      {selects.map((select) => (
        <label key={select.name} className={cn(FIELD, "lg:flex-1 lg:before:absolute lg:before:inset-y-3 lg:before:-start-0.5 lg:before:w-px lg:before:bg-line")}>
          <span className="block text-xs text-slate">{select.label}</span>
          <select name={select.name} value={params.get(select.name) ?? ""} onChange={(e) => update(select.name, e.target.value)} className={cn(CONTROL, "cursor-pointer pe-6")}>
            <option value="">{select.all}</option>
            {select.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute end-5 bottom-3.5 size-4 text-brand-700" aria-hidden="true" />
        </label>
      ))}
      <button
        type="submit"
        aria-label={submit}
        className="grid h-14 place-items-center rounded-full bg-brand-600 text-white shadow-[0_1rem_2rem_-0.75rem_rgb(74_64_232/0.8)] outline-none transition-colors hover:bg-ink-950 focus-visible:ring-4 focus-visible:ring-ring/60 sm:max-lg:col-span-2 lg:w-14 lg:shrink-0"
      >
        {pending ? <Spinner className="size-5" /> : <SearchIcon className="size-5" aria-hidden="true" />}
      </button>
    </form>
  );
}
