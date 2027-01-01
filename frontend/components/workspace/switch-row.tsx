"use client";

import { useId } from "react";
import { Switch } from "@/components/ui/switch";

interface Props {
  title: string;
  text?: string;
  on: boolean;
  /** Says the position of the switch in words as well. */
  state?: string;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}

export function SwitchRow({ title, text, on, state, disabled, onChange }: Props) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6 py-5 first:pt-0 last:pb-0">
      <div className="max-w-2xl">
        <h3 id={`${id}t`} className="font-semibold">
          {title}
        </h3>
        {text && (
          <p id={`${id}d`} className="mt-1 text-sm leading-6 text-slate">
            {text}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-3 pt-1 text-sm">
        {state && <span className="text-slate max-sm:sr-only">{state}</span>}
        <Switch aria-labelledby={`${id}t`} aria-describedby={text && `${id}d`} checked={on} disabled={disabled} onCheckedChange={onChange} />
      </div>
    </div>
  );
}
