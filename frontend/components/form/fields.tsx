"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues, type UseFormReturn } from "react-hook-form";
import { Combobox, type ComboboxOption } from "@/components/combobox";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useLocale, useMessages } from "@/i18n/client";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

interface Base<T extends FieldValues> {
  // The output type of a form does not matter to a single field
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<T, any, any>;
  name: FieldPath<T>;
  label: ReactNode;
  hint?: ReactNode;
  /** Shown behind the label of a field that can stay empty. */
  optional?: string;
  className?: string;
}

function Shell({ id, label, hint, optional, error, className, children }: Omit<Base<FieldValues>, "control" | "name"> & { id: string; error?: { message?: string }; children: ReactNode }) {
  return (
    <Field data-invalid={!!error} className={cn("gap-1.5", className)}>
      <FieldLabel htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">({optional})</span>}
      </FieldLabel>
      {children}
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}

const described = (id: string, hint: unknown, error: unknown) => [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

export function TextField<T extends FieldValues>({ control, name, label, hint, optional, className, ...input }: Base<T> & Omit<ComponentProps<"input">, "name">) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Shell id={id} {...{ label, hint, optional, className, error }}>
          <Input id={id} {...input} {...field} value={field.value ?? ""} aria-invalid={!!error} aria-describedby={described(id, hint, error)} />
        </Shell>
      )}
    />
  );
}

export function PasswordField<T extends FieldValues>({
  control, name, label, hint, className, showLabel, hideLabel, ...input
}: Base<T> & Omit<ComponentProps<"input">, "name"> & { showLabel: string; hideLabel: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Shell id={id} {...{ label, hint, className, error }}>
          <InputGroup>
            <InputGroupInput id={id} {...input} {...field} type={visible ? "text" : "password"} aria-invalid={!!error} aria-describedby={described(id, hint, error)} />
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label={visible ? hideLabel : showLabel} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOffIcon /> : <EyeIcon />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </Shell>
      )}
    />
  );
}

export function TextareaField<T extends FieldValues>({ control, name, label, hint, optional, className, ...input }: Base<T> & Omit<ComponentProps<"textarea">, "name">) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Shell id={id} {...{ label, hint, optional, className, error }}>
          <Textarea id={id} rows={5} {...input} {...field} value={field.value ?? ""} aria-invalid={!!error} aria-describedby={described(id, hint, error)} />
        </Shell>
      )}
    />
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectField<T extends FieldValues>({
  control, name, label, hint, optional, className, options, placeholder, disabled,
}: Base<T> & { options: SelectOption[]; placeholder?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Shell id={id} {...{ label, hint, optional, className, error }}>
          <NativeSelect id={id} className="w-full" disabled={disabled} {...field} value={field.value ?? ""} aria-invalid={!!error} aria-describedby={described(id, hint, error)}>
            {placeholder !== undefined && <NativeSelectOption value="">{placeholder}</NativeSelectOption>}
            {options.map((o) => (
              <NativeSelectOption key={o.value} value={o.value}>
                {o.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Shell>
      )}
    />
  );
}

export function ComboboxField<T extends FieldValues>({
  control, name, label, hint, optional, className, onPick, ...props
}: Base<T> & { options: ComboboxOption[]; known?: ComboboxOption; onSearch?: (text: string) => void; onPick?: (value: string) => void; placeholder: string; search: string; empty: string; disabled?: boolean }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Shell id={id} {...{ label, hint, optional, className, error }}>
          <Combobox
            id={id}
            value={field.value ?? null}
            onChange={(value) => {
              field.onChange(value);
              onPick?.(value);
            }}
            {...props}
            aria-invalid={!!error}
            aria-describedby={described(id, hint, error)}
          />
        </Shell>
      )}
    />
  );
}

export function CheckboxField<T extends FieldValues>({ control, name, label, hint, className }: Omit<Base<T>, "optional">) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Field orientation="horizontal" data-invalid={!!error} className={cn("items-start", className)}>
          <Checkbox
            id={id}
            ref={field.ref}
            name={field.name}
            onBlur={field.onBlur}
            checked={!!field.value}
            onCheckedChange={(checked) => field.onChange(checked === true)}
            aria-invalid={!!error}
            aria-describedby={described(id, hint, error)}
          />
          <FieldContent>
            <FieldLabel htmlFor={id} className="inline leading-6 font-normal">
              {label}
            </FieldLabel>
            {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
            <FieldError id={`${id}-error`} errors={[error]} />
          </FieldContent>
        </Field>
      )}
    />
  );
}

/** The message for an error in the language of the page. The backend explains itself in English, so its own words are the best ones there. */
export function useErrorText() {
  const { errors } = useMessages("common");
  const english = useLocale() === "en";
  return (error: unknown) => {
    if (!(error instanceof ApiError)) return errors.text;
    const translated = (errors.codes as Record<string, string>)[error.code];
    return english && error.status > 0 && error.message ? error.message : (translated ?? error.message);
  };
}

/** Puts the backend's messages next to their fields. Returns the text for everything that belongs to no field. */
export function useServerErrors<T extends FieldValues>(form: Pick<UseFormReturn<T>, "getValues" | "setError">) {
  const errorText = useErrorText();
  return (error: unknown): string | null => {
    const fields = error instanceof ApiError ? Object.entries(error.fieldErrors) : [];
    const known = fields.filter(([field]) => field in form.getValues());
    known.forEach(([field, message], i) => form.setError(field as FieldPath<T>, { message }, { shouldFocus: i === 0 }));
    return known.length ? null : errorText(error);
  };
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm leading-6 text-red-700 ring-1 ring-red-700/15 ring-inset">
      {children}
    </p>
  );
}
