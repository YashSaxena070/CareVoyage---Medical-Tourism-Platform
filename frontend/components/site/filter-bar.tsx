"use client";

import { SearchIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";

export interface FilterSelect {
  name: string;
  label: string;
  all: string;
  options: { value: string; label: string }[];
}

/** Filters live in the address, so a filtered list can be shared and the back button works. Without scripts it is a normal form. */
export function FilterBar({ search, selects, submit }: { search: { label: string; placeholder: string }; selects: FilterSelect[]; submit: string }) {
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
      className="mt-8 flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        update("q", text.trim());
      }}
    >
      <div className="w-full sm:w-72">
        <label htmlFor="filter-q" className="mb-1.5 block text-sm font-medium">
          {search.label}
        </label>
        <InputGroup className="bg-white">
          <InputGroupAddon>{pending ? <Spinner /> : <SearchIcon aria-hidden="true" />}</InputGroupAddon>
          <InputGroupInput
            id="filter-q"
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
          />
        </InputGroup>
      </div>
      {selects.map((select) => (
        <div key={select.name} className="min-w-44 flex-1 sm:flex-none">
          <label htmlFor={`filter-${select.name}`} className="mb-1.5 block text-sm font-medium">
            {select.label}
          </label>
          <NativeSelect
            id={`filter-${select.name}`}
            name={select.name}
            className="w-full bg-white"
            value={params.get(select.name) ?? ""}
            onChange={(e) => update(select.name, e.target.value)}
          >
            <NativeSelectOption value="">{select.all}</NativeSelectOption>
            {select.options.map((o) => (
              <NativeSelectOption key={o.value} value={o.value}>
                {o.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      ))}
      <noscript>
        <button className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-white">{submit}</button>
      </noscript>
    </form>
  );
}
