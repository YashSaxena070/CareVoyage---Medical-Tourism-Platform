"use client";

import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import type { Column } from "@/components/workspace/data-table";
import { Panel } from "@/components/workspace/page";
import { number } from "@/lib/format";
import { cn } from "@/lib/utils";

/** How much of a limit is used. The words carry the message, the bar only repeats it. */
export function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  const full = value >= max;
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} aria-valuetext={`${value} of ${max}`} className="min-w-32">
      <p className="tabular-nums">
        {number(value)} of {number(max)}
        {full && <span className="ms-2 text-amber-700">Full</span>}
      </p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
        <div className={cn("h-full rounded-full", full ? "bg-chart-2" : "bg-chart-1")} style={{ width: `${Math.min(100, (value / Math.max(1, max)) * 100)}%` }} />
      </div>
    </div>
  );
}

export interface BarRow {
  key: string;
  label: string;
  value: number;
  hint?: ReactNode;
}

/** Bars that lie on their side, with their name and number above. It reads like a table, so it needs no second view. */
export function BarList({ rows, empty = "Nothing in this period" }: { rows: BarRow[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-slate">{empty}</p>;
  return (
    <ol className="space-y-4">
      {rows.map((r) => (
        <li key={r.key} className="text-sm">
          <p className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 text-navy-900">{r.label}</span>
            <span className="shrink-0">
              {r.hint && <span className="me-3 text-slate">{r.hint}</span>}
              <span className="font-semibold text-navy-950 tabular-nums">{number(r.value)}</span>
            </span>
          </p>
          <div aria-hidden="true" className="mt-1.5 h-2.5 border-s border-chart-muted">
            {r.value > 0 && <div className="h-full rounded-e-[4px] bg-chart-1" style={{ width: `${(r.value / max) * 100}%` }} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

interface ColumnChartProps<T> {
  label: string;
  rows: T[];
  value: (row: T) => number;
  /** The name of a column below the axis. */
  tick: (row: T) => string;
  /** The name of a column in the note that opens on hover and with the arrow keys. */
  title: (row: T) => string;
  format: (value: number) => string;
  axis?: (value: number) => string;
  /** Charts next to each other share one scale. */
  max?: number;
  height?: number;
  axisWidth?: number;
}

const AXIS_TEXT = { fill: "var(--slate)", fontSize: 12 };

export function ColumnChart<T extends object>({ label, rows, value, tick, title, format, axis = format, max, height = 220, axisWidth = 32 }: ColumnChartProps<T>) {
  return (
    <figure aria-label={label} className="[&_.recharts-surface]:outline-none [&_.recharts-wrapper:focus-within]:rounded-md [&_.recharts-wrapper:focus-within]:ring-3 [&_.recharts-wrapper:focus-within]:ring-ring/50">
      <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 320, height }}>
        <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%" title={label}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey={(row: T) => tick(row)} tickLine={false} axisLine={{ stroke: "var(--chart-muted)" }} tick={AXIS_TEXT} tickMargin={8} minTickGap={12} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={AXIS_TEXT} tickFormatter={axis} width={axisWidth} domain={[0, max && max > 0 ? max : "auto"]} tickCount={5} />
          <Tooltip
            cursor={{ fill: "var(--mist)" }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const row = active ? (payload?.[0]?.payload as T | undefined) : undefined;
              if (!row) return null;
              return (
                <div className="rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm shadow-lg">
                  <p className="font-semibold text-navy-950 tabular-nums">{format(value(row))}</p>
                  <p className="text-slate">{title(row)}</p>
                </div>
              );
            }}
          />
          <Bar dataKey={(row: T) => value(row)} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

interface ChartPanelProps<T> {
  title: string;
  text?: ReactNode;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  children: ReactNode;
}

/** Every chart can also be read as a table. */
export function ChartPanel<T>({ title, text, rows, columns, rowKey, children }: ChartPanelProps<T>) {
  const [table, setTable] = useState(false);
  return (
    <Panel
      title={title}
      text={text}
      action={
        <Button variant="ghost" size="sm" onClick={() => setTable(!table)}>
          {table ? "Show the chart" : "Show as a table"}
        </Button>
      }
    >
      {table ? (
        <div className="max-h-96 overflow-auto">
          <table aria-label={title} className="w-full text-sm">
            <thead>
              <tr className="border-b border-line">
                {columns.map((c) => (
                  <th key={c.head} scope="col" className={cn("sticky top-0 bg-white px-3 py-2.5 text-start font-medium text-slate first:ps-0 last:pe-0", c.end && "text-end")}>
                    {c.head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={rowKey(row)}>
                  {columns.map((c) => (
                    <td key={c.head} className={cn("px-3 py-2.5 first:ps-0 last:pe-0", c.end && "text-end tabular-nums")}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </Panel>
  );
}
