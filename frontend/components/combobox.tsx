"use client";

import { Command } from "cmdk";
import { CheckIcon, ChevronsUpDownIcon, SearchIcon } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  hint?: string;
  keywords?: string[];
}

interface Props {
  id?: string;
  options: ComboboxOption[];
  /** The chosen entry of a saved record, for lists that load only a part. */
  known?: ComboboxOption;
  /** Takes over the search, for lists that the backend filters. */
  onSearch?: (text: string) => void;
  value: string | null;
  onChange: (value: string) => void;
  placeholder: string;
  search: string;
  empty: string;
  className?: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/** A select with a search field, for lists that are too long to scroll. */
export function Combobox({ id, options, known, onSearch, value, onChange, placeholder, search, empty, className, disabled, ...aria }: Props) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState(known);
  const selected = options.find((o) => o.value === value) ?? [last, known].find((o) => o?.value === value);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) onSearch?.("");
      }}
    >
      <PopoverTrigger
        id={id}
        role="combobox"
        aria-expanded={open}
        disabled={disabled}
        {...aria}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-input bg-white px-4 text-start text-sm shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
          className,
        )}
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.label ?? placeholder}</span>
        <ChevronsUpDownIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 gap-0 p-0">
        <Command loop shouldFilter={!onSearch} filter={(item, text, keywords) => (`${item} ${keywords?.join(" ") ?? ""}`.toLocaleLowerCase().includes(text.trim().toLocaleLowerCase()) ? 1 : 0)}>
          <div className="flex items-center gap-2.5 border-b border-line px-4">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Command.Input placeholder={search} onValueChange={onSearch} className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </div>
          <Command.List className="max-h-72 overflow-y-auto overscroll-contain p-1.5">
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">{empty}</Command.Empty>
            {options.map((option) => (
              <Command.Item
                key={option.value}
                value={option.value}
                keywords={[option.label, option.hint ?? "", ...(option.keywords ?? [])]}
                onSelect={() => {
                  setLast(option);
                  onChange(option.value);
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm outline-none data-[selected=true]:bg-accent"
              >
                <CheckIcon className={cn("size-4 shrink-0 text-brand-600", option.value !== value && "invisible")} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.hint && <span className="shrink-0 text-xs text-muted-foreground">{option.hint}</span>}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
