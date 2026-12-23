"use client";

import { useMemo } from "react";
import { ActionForm } from "@/components/form/action-form";
import { CheckboxField, ComboboxField, SelectField, TextField } from "@/components/form/fields";
import { PageHead, Panel } from "@/components/workspace/page";
import { useReloadAccount } from "@/components/workspace/session";
import { Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useLocale, useMessages } from "@/i18n/client";
import { LOCALES, LOCALE_NAMES, type Locale } from "@/i18n/config";
import { fill } from "@/i18n/text";
import { api } from "@/lib/api";
import { countryName, currencyName, zoneName } from "@/lib/format";
import { saveLocale, savePlace } from "@/lib/preferences";
import type { CountryView, PatientProfileView, RateView } from "@/types/api";
import { profileSchema } from "@/validations/patient";

/** Every time zone the browser knows, and always the one that is saved already. */
function useZones(current: string) {
  const locale = useLocale();
  return useMemo(() => {
    const known = Intl.supportedValuesOf("timeZone");
    return (known.includes(current) ? known : [current, ...known]).map((value) => {
      const [region, ...place] = value.split("/");
      return { value, label: place.length ? place.join(", ").replaceAll("_", " ") : region, hint: zoneName(value, locale), keywords: [value.replaceAll("_", " ")] };
    });
  }, [current, locale]);
}

function ProfileForm({ profile: p, countries, currencies }: { profile: PatientProfileView; countries: CountryView[]; currencies: RateView[] }) {
  const t = useMessages("patient");
  const labels = useMessages("auth").register;
  const common = useMessages("common");
  const locale = useLocale();
  const reload = useReloadAccount();
  const zones = useZones(p.timeZone);
  const locked = p.verificationStatus === "VERIFIED";
  return (
    <ActionForm
      schema={profileSchema(common.errors)}
      values={{
        fullName: p.fullName,
        dateOfBirth: p.dateOfBirth,
        phone: p.phone,
        countryCode: p.countryCode,
        city: p.city ?? "",
        preferredLanguage: p.preferredLanguage,
        preferredCurrency: p.preferredCurrency,
        timeZone: p.timeZone,
        emergencyContactName: p.emergencyContactName,
        emergencyContactPhone: p.emergencyContactPhone,
        emergencyContactRelation: p.emergencyContactRelation,
        whatsappOptIn: p.whatsappOptIn,
      }}
      onSubmit={(v) => api.put<PatientProfileView>("/patient/profile", { ...v, city: v.city || null })}
      done={t.profile.saved}
      onDone={async (saved) => {
        savePlace(saved.countryCode, saved.preferredCurrency);
        if (saved.preferredLanguage !== locale) {
          saveLocale(saved.preferredLanguage as Locale);
          window.location.reload();
        } else {
          await reload();
        }
      }}
      submit={common.save}
      className="max-w-4xl space-y-6"
    >
      {({ control }) => (
        <>
          <Panel title={t.profile.about} text={locked ? t.profile.locked : undefined}>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField control={control} name="fullName" label={labels.fullName} autoComplete="name" readOnly={locked} className={locked ? "[&_input]:bg-mist [&_input]:text-slate" : undefined} />
              <TextField control={control} name="dateOfBirth" type="date" label={labels.birth} autoComplete="bday" readOnly={locked} className={locked ? "[&_input]:bg-mist [&_input]:text-slate" : undefined} />
              <TextField control={control} name="phone" type="tel" dir="ltr" label={labels.phone} autoComplete="tel" />
              <SelectField control={control} name="countryCode" label={labels.country} options={countries.map((c) => ({ value: c.code, label: countryName(c.code, locale) })).sort((a, b) => a.label.localeCompare(b.label, locale))} />
              <TextField control={control} name="city" label={t.profile.city} optional={common.optional} autoComplete="address-level2" />
            </div>
          </Panel>
          <Panel title={t.profile.settings}>
            <div className="grid gap-5 sm:grid-cols-2">
              <SelectField control={control} name="preferredLanguage" label={labels.language} options={LOCALES.map((value) => ({ value, label: LOCALE_NAMES[value] }))} />
              <SelectField control={control} name="preferredCurrency" label={t.profile.currency} options={currencies.map((c) => ({ value: c.currency, label: `${c.currency}, ${currencyName(c.currency, locale)}` }))} />
              <ComboboxField control={control} name="timeZone" label={t.profile.timeZone} options={zones} placeholder={t.profile.timeZone} search={t.profile.zoneSearch} empty={t.profile.zoneEmpty} className="sm:col-span-2" />
              <CheckboxField control={control} name="whatsappOptIn" label={labels.whatsapp} className="sm:col-span-2" />
            </div>
          </Panel>
          <Panel title={t.profile.contact} text={labels.contactText}>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField control={control} name="emergencyContactName" label={t.profile.contactName} />
              <TextField control={control} name="emergencyContactPhone" type="tel" dir="ltr" label={t.profile.contactPhone} />
              <TextField control={control} name="emergencyContactRelation" label={labels.contactRelation} placeholder={labels.relationPlaceholder} />
            </div>
          </Panel>
        </>
      )}
    </ActionForm>
  );
}

export function Profile() {
  const t = useMessages("patient");
  const profile = useApi<PatientProfileView>("/patient/profile");
  const countries = useApi<CountryView[]>("/public/countries");
  const currencies = useApi<RateView[]>("/public/currencies");
  return (
    <>
      <PageHead
        title={t.profile.title}
        text={
          <>
            {t.profile.text}
            {profile.data && <span className="block text-sm">{fill(t.overview.number, { number: profile.data.patientNumber })}</span>}
          </>
        }
      />
      <Loaded query={profile}>
        {(p) => (countries.data && currencies.data ? <ProfileForm profile={p} countries={countries.data} currencies={currencies.data} /> : null)}
      </Loaded>
    </>
  );
}
