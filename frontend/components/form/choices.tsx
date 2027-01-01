"use client";

import { useId, type ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import type { SelectOption } from "@/components/form/fields";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

interface Props<T extends FieldValues> {
  // The output type of a form does not matter to a single field
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<T, any, any>;
  name: FieldPath<T>;
  label: ReactNode;
  hint?: ReactNode;
  options: (SelectOption & { hint?: ReactNode })[];
  className?: string;
}

const LEGEND = "mb-2 text-sm font-medium";

/** Several answers to one question. The value is a list. */
export function ChecksField<T extends FieldValues>({ control, name, label, hint, options, className }: Props<T>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => {
        const chosen = (field.value ?? []) as string[];
        return (
          <fieldset aria-describedby={error ? `${id}-error` : undefined}>
            <legend className={LEGEND}>{label}</legend>
            {hint && <FieldDescription className="-mt-1 mb-2">{hint}</FieldDescription>}
            <div className={cn("grid gap-x-6 gap-y-2.5 sm:grid-cols-2", className)}>
              {options.map((o) => (
                <label key={o.value} className="flex cursor-pointer items-start gap-2.5 text-sm leading-5">
                  <Checkbox
                    checked={chosen.includes(o.value)}
                    onBlur={field.onBlur}
                    onCheckedChange={(on) => field.onChange(on ? [...chosen, o.value] : chosen.filter((v) => v !== o.value))}
                    aria-invalid={!!error}
                  />
                  <span>
                    {o.label}
                    {o.hint && <span className="block text-slate">{o.hint}</span>}
                  </span>
                </label>
              ))}
            </div>
            <FieldError id={`${id}-error`} errors={[error]} className="mt-2" />
          </fieldset>
        );
      }}
    />
  );
}

/** One answer out of a few that are worth reading. */
export function ChoiceField<T extends FieldValues>({ control, name, label, hint, options, className }: Props<T>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <fieldset aria-describedby={error ? `${id}-error` : undefined}>
          <legend className={LEGEND}>{label}</legend>
          {hint && <FieldDescription className="-mt-1 mb-2">{hint}</FieldDescription>}
          <RadioGroup value={field.value ?? ""} onValueChange={field.onChange} onBlur={field.onBlur} className={cn("gap-2", className)}>
            {options.map((o) => (
              <label key={o.value} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line px-4 py-3 text-sm leading-5 transition-colors hover:bg-mist has-data-checked:border-brand-600 has-data-checked:bg-brand-50">
                <RadioGroupItem value={o.value} className="mt-0.5" />
                <span>
                  <span className="font-medium">{o.label}</span>
                  {o.hint && <span className="mt-0.5 block text-slate">{o.hint}</span>}
                </span>
              </label>
            ))}
          </RadioGroup>
          <FieldError id={`${id}-error`} errors={[error]} className="mt-2" />
        </fieldset>
      )}
    />
  );
}
