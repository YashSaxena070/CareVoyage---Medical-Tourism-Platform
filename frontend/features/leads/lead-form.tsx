"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheckIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { CheckboxField, ComboboxField, FormError, SelectField, TextField, TextareaField, useServerErrors } from "@/components/form/fields";
import type { ComboboxOption } from "@/components/combobox";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useLocale, useMessages } from "@/i18n/client";
import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import { fill } from "@/i18n/text";
import { publicApi } from "@/lib/api";
import { countryName } from "@/lib/format";
import type { LeadRequest, LeadType } from "@/types/api";
import { leadSchema, type LeadValues } from "@/validations/lead";

const NO_TREATMENT = "none";

interface Props {
  type: LeadType;
  treatments: ComboboxOption[];
  countries: string[];
  country: string;
  treatment?: string;
  /** For example the hospital whose page led here. It becomes part of the message to the coordinator. */
  about?: string;
}

export function LeadForm({ type, treatments, countries, country, treatment, about }: Props) {
  const t = useMessages("contact");
  const common = useMessages("common");
  const locale = useLocale();
  const consultation = type === "CONSULTATION";
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => leadSchema(common.errors), [common.errors]);
  const form = useForm<LeadValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: "", email: "", phone: "", countryCode: country, treatmentSlug: treatment ?? NO_TREATMENT, preferredLanguage: locale, message: "", privacyAccepted: false, website: "",
    },
  });
  const places = countries.map((code) => ({ value: code, label: countryName(code, locale) })).sort((a, b) => a.label.localeCompare(b.label, locale));

  const explain = useServerErrors(form);

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    const request: LeadRequest = {
      ...values,
      type,
      phone: values.phone || null,
      treatmentSlug: consultation && values.treatmentSlug !== NO_TREATMENT ? values.treatmentSlug : null,
      message: about ? `[${about}] ${values.message}`.slice(0, 2000) : values.message,
      website: values.website || null,
    };
    try {
      await publicApi.post("/public/leads", request);
      setSentTo(values.email);
    } catch (e) {
      setError(explain(e));
    }
  });

  if (sentTo) {
    return (
      <div role="status" className="rounded-xl border border-line bg-green-50 p-8">
        <CircleCheckIcon className="size-7 text-green-700" aria-hidden="true" />
        <h2 className="display mt-4 text-2xl">{t.sentTitle}</h2>
        <p className="mt-2 leading-7">{fill(t.sentText, { email: sentTo })}</p>
        <Button asChild className="mt-6">
          <Link href="/register">{common.actions.register}</Link>
        </Button>
      </div>
    );
  }

  const [before, after] = t.accept.split("{policy}");
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-6">
      {about && <p className="rounded-md bg-teal-50 px-4 py-3 text-sm text-teal-800">{fill(t.about, { name: about })}</p>}
      <div className="grid gap-6 sm:grid-cols-2">
        <TextField control={form.control} name="fullName" label={t.name} autoComplete="name" />
        <TextField control={form.control} name="email" label={t.email} type="email" autoComplete="email" dir="ltr" />
        <TextField control={form.control} name="phone" label={t.phone} optional={common.optional} type="tel" autoComplete="tel" dir="ltr" />
        <SelectField control={form.control} name="countryCode" label={t.country} options={places} />
        {consultation && (
          <ComboboxField
            control={form.control}
            name="treatmentSlug"
            label={t.treatment}
            options={[{ value: NO_TREATMENT, label: t.noTreatment }, ...treatments]}
            placeholder={t.noTreatment}
            search={common.search}
            empty={common.empty.title}
          />
        )}
        <SelectField control={form.control} name="preferredLanguage" label={t.language} options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))} />
      </div>
      <TextareaField control={form.control} name="message" label={consultation ? t.consultationMessage : t.message} hint={t.messageHint} rows={6} maxLength={2000} />
      {/* A trap for form robots. People never see or reach this field. */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-0 overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" {...form.register("website")} />
        </label>
      </div>
      <CheckboxField
        control={form.control}
        name="privacyAccepted"
        label={
          <>
            {before}
            <SiteLink href="/privacy" target="_blank" className="font-medium text-teal-700 underline underline-offset-4">
              {common.footer.privacy}
            </SiteLink>
            {after}
          </>
        }
      />
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting && <Spinner />}
        {consultation ? t.submitConsultation : t.submit}
      </Button>
    </form>
  );
}
