"use client";

import type { ReactElement, ReactNode } from "react";
import { FormDialog } from "@/components/form/action-form";
import { ComboboxField, TextareaField, TextField } from "@/components/form/fields";
import { BulletList, Facts } from "@/components/site/section";
import { DemoTag } from "@/components/site/tags";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { days, inr } from "@/lib/format";
import { staffLabel } from "@/lib/labels";
import type { PackageView, PageResponse, TreatmentCard } from "@/types/api";
import { packageSchema } from "@/validations/staff";

/** Adds or changes a price range. Every change goes back to an administrator. */
export function PackageDialog({ path, value: p, trigger }: { path: string; value?: PackageView; trigger: ReactElement }) {
  const { errors, optional } = useMessages("common");
  const treatments = useApi<PageResponse<TreatmentCard>>("/public/treatments", { params: { size: 100 } });
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={p ? `Change ${p.packageName}` : "Add a package"}
      text="An administrator checks the package before patients can see it. The website shows it as a price range and not as a quotation."
      schema={packageSchema(errors)}
      values={{
        treatmentSlug: p?.treatmentSlug ?? "",
        packageName: p?.packageName ?? "",
        description: p?.description ?? "",
        priceMinInr: p ? String(p.priceMinInr) : "",
        priceMaxInr: p ? String(p.priceMaxInr) : "",
        stayDays: p ? String(p.stayDays) : "",
        included: p?.included.join("\n") ?? "",
        excluded: p?.excluded.join("\n") ?? "",
      }}
      onSubmit={(v) => (p ? api.put<PackageView>(`${path}/${p.id}`, v) : api.post<PackageView>(path, v))}
      submit="Send for review"
      done="The package was sent for review"
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <ComboboxField
            control={control}
            name="treatmentSlug"
            label="Treatment"
            className="sm:col-span-2"
            options={(treatments.data?.items ?? []).map((t) => ({ value: t.slug, label: t.name }))}
            placeholder="Choose a treatment"
            search="Search treatments"
            empty="No treatment matches"
          />
          <TextField control={control} name="packageName" label="Name of the package" className="sm:col-span-2" maxLength={160} />
          <TextareaField control={control} name="description" label="Description" className="sm:col-span-2" rows={3} maxLength={600} />
          <TextField control={control} name="priceMinInr" label="Lowest price in rupees" inputMode="decimal" />
          <TextField control={control} name="priceMaxInr" label="Highest price in rupees" inputMode="decimal" />
          <TextField control={control} name="stayDays" label="Hospital stay in days" inputMode="numeric" />
          <TextareaField control={control} name="included" label="Included" hint="One entry per line" className="sm:col-span-2" rows={5} />
          <TextareaField control={control} name="excluded" label="Not included" optional={optional} hint="One entry per line" className="sm:col-span-2" rows={3} />
        </div>
      )}
    </FormDialog>
  );
}

export function PackageCard({ p, showHospital, children }: { p: PackageView; showHospital?: boolean; children?: ReactNode }) {
  const when = useWhen();
  return (
    <article className="rounded-xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">{p.packageName}</h3>
          <p className="mt-1 text-sm text-slate">{[p.treatmentName, showHospital && p.hospitalName].filter(Boolean).join(" · ")}</p>
        </div>
        <Status value={p.status} label={p.status === "PENDING_REVIEW" ? "Waiting for review" : undefined} />
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-6">{p.description}</p>
      <div className="mt-4 grid items-start gap-x-10 gap-y-5 md:grid-cols-2">
        <Facts
          items={[
            ["Price range", p.priceMinInr === p.priceMaxInr ? inr(p.priceMinInr) : `${inr(p.priceMinInr)} – ${inr(p.priceMaxInr)}`],
            ["Hospital stay", days(p.stayDays)],
            ["Source", staffLabel(p.priceSource)],
            ["Last checked", p.lastVerifiedOn ? when.date(p.lastVerifiedOn) : "Not yet"],
          ]}
        />
        <div className="space-y-4 text-sm">
          <BulletList items={p.included} />
          {p.excluded.length > 0 && <BulletList items={p.excluded} tone="minus" />}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {children}
        {p.demo && <DemoTag>Fictional demo price</DemoTag>}
      </div>
    </article>
  );
}
