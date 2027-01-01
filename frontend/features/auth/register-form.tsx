"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { CheckboxField, FormError, PasswordField, SelectField, TextField, useServerErrors } from "@/components/form/fields";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useLocale, useMessages } from "@/i18n/client";
import { LOCALES, LOCALE_NAMES } from "@/i18n/config";
import { fill } from "@/i18n/text";
import { publicApi } from "@/lib/api";
import { countryName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RegisterRequest } from "@/types/api";
import { REGISTER_STEPS, adultSince, registerSchema, type RegisterValues } from "@/validations/auth";
import { AuthHeading, rememberEmail } from "./shared";

export function RegisterForm({ countries, country }: { countries: string[]; country: string }) {
  const texts = useMessages("auth");
  const t = texts.register;
  const common = useMessages("common");
  const locale = useLocale();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLParagraphElement>(null);
  const schema = useMemo(() => registerSchema(common.errors, texts), [common.errors, texts]);
  const form = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      email: "", password: "", fullName: "", phone: "", countryCode: country, preferredLanguage: locale, dateOfBirth: "", emergencyContactName: "", emergencyContactPhone: "",
      emergencyContactRelation: "", acceptTerms: false, acceptPrivacy: false, whatsappOptIn: false,
    },
  });
  const explain = useServerErrors(form);
  const name = useWatch({ control: form.control, name: "fullName" });
  const places = countries.map((code) => ({ value: code, label: countryName(code, locale) })).sort((a, b) => a.label.localeCompare(b.label, locale));
  const last = step === REGISTER_STEPS.length - 1;

  const show = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => heading.current?.focus());
  };

  const send = form.handleSubmit(async (values) => {
    setError(null);
    const request: RegisterRequest = { ...values, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    try {
      await publicApi.post("/auth/register", request);
      rememberEmail(values.email);
      router.push("/verify-email");
    } catch (e) {
      setError(explain(e));
      const wrong = REGISTER_STEPS.findIndex((fields) => fields.some((field) => form.getFieldState(field).invalid));
      if (wrong >= 0 && wrong !== step) setStep(wrong);
    }
  });

  return (
    <>
      <AuthHeading title={t.title} text={t.text} />
      <div className="mb-7">
        <p ref={heading} tabIndex={-1} className="text-sm outline-none">
          <span className="text-slate">{fill(t.step, { step: step + 1, total: REGISTER_STEPS.length })}</span>
          <span className="mt-0.5 block text-lg font-semibold">{t.steps[step]}</span>
        </p>
        <div aria-hidden="true" className="mt-3 flex gap-1.5">
          {REGISTER_STEPS.map((_, i) => (
            <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i <= step ? "bg-brand-600" : "bg-brand-100")} />
          ))}
        </div>
      </div>
      <form
        method="post"
        noValidate
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (last) await send();
          else if (await form.trigger(REGISTER_STEPS[step], { shouldFocus: true })) show(step + 1);
        }}
      >
        {step === 0 && (
          <>
            <TextField control={form.control} name="email" label={t.email} type="email" autoComplete="username" dir="ltr" />
            <PasswordField control={form.control} name="password" label={t.password} hint={t.passwordHint} autoComplete="new-password" showLabel={texts.signIn.showPassword} hideLabel={texts.signIn.hidePassword} />
          </>
        )}
        {step === 1 && (
          <>
            <TextField control={form.control} name="fullName" label={t.fullName} autoComplete="name" />
            <TextField control={form.control} name="dateOfBirth" label={t.birth} hint={t.birthHint} type="date" autoComplete="bday" max={adultSince()} />
            <TextField control={form.control} name="phone" label={t.phone} type="tel" autoComplete="tel" dir="ltr" />
            <SelectField control={form.control} name="countryCode" label={t.country} options={places} />
            <SelectField control={form.control} name="preferredLanguage" label={t.language} options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))} />
          </>
        )}
        {last && (
          <>
            <p className="leading-6 text-slate">{t.contactText}</p>
            <TextField control={form.control} name="emergencyContactName" label={t.contactName} autoComplete="off" />
            <TextField control={form.control} name="emergencyContactPhone" label={t.contactPhone} type="tel" autoComplete="off" dir="ltr" />
            <TextField control={form.control} name="emergencyContactRelation" label={t.contactRelation} placeholder={t.relationPlaceholder} autoComplete="off" />
            <div className="space-y-4 border-t border-line pt-5">
              <CheckboxField control={form.control} name="acceptTerms" label={<Policy text={t.acceptTerms} mark="{terms}" href="/terms" name={common.footer.terms} />} />
              <CheckboxField control={form.control} name="acceptPrivacy" label={<Policy text={t.acceptPrivacy} mark="{privacy}" href="/privacy" name={common.footer.privacy} />} />
              <CheckboxField control={form.control} name="whatsappOptIn" label={t.whatsapp} />
            </div>
          </>
        )}
        <FormError>{error}</FormError>
        <div className="flex gap-3 pt-1">
          {step > 0 && (
            <Button type="button" size="lg" variant="outline" onClick={() => show(step - 1)}>
              {common.back}
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner />}
            {last ? t.submit : t.next}
          </Button>
        </div>
      </form>
      {step === 0 && !name && (
        <p className="mt-8 border-t border-line pt-6 text-sm">
          {t.haveAccount}{" "}
          <Link href="/login" className="font-medium text-brand-700 underline-offset-4 hover:underline">
            {texts.signIn.submit}
          </Link>
        </p>
      )}
    </>
  );
}

function Policy({ text, mark, href, name }: { text: string; mark: string; href: string; name: string }) {
  const [before, after] = text.split(mark);
  return (
    <>
      {before}
      <SiteLink href={href} target="_blank" className="font-medium text-brand-700 underline underline-offset-4">
        {name}
      </SiteLink>
      {after}
    </>
  );
}
