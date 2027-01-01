"use client";

import { MapIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useController, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { PlaceKind } from "@/types/api";
import { readPosition, writePosition } from "@/validations/common";
import { LazyMap } from "./place-map";

interface Props<T extends FieldValues> {
  // The output type of a form does not matter to a single field
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<T, any, any>;
  name: FieldPath<T>;
  kind: PlaceKind;
  label?: string;
  className?: string;
}

/** Latitude and longitude, typed or chosen on the map. Only staff fills it in, so it is in English. */
export function PositionField<T extends FieldValues>({ control, name, kind, label = "Position on the map", className }: Props<T>) {
  const { optional } = useMessages("common");
  const { field } = useController({ control, name });
  const [open, setOpen] = useState(false);
  const text = field.value as string;
  const pins = useMemo(() => {
    const position = readPosition(text);
    return position ? [{ kind, name: "Chosen position", position }] : [];
  }, [text, kind]);
  return (
    <div className={cn("space-y-3", className)}>
      <TextField control={control} name={name} label={label} optional={optional} placeholder="28.52450, 77.20660" hint="Latitude and longitude. Patients see the place on a map." maxLength={40} />
      {open ? (
        <LazyMap places={pins} onPick={(p) => field.onChange(writePosition(p))} className="h-72" />
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
          <MapIcon aria-hidden="true" />
          Choose on the map
        </Button>
      )}
    </div>
  );
}
