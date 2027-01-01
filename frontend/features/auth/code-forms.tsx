"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormError, PasswordField, TextField, useErrorText, useServerErrors } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { publicApi } from "@/lib/api";
import type { AuthResult } from "@/types/api";
import { emailSchema, resetSchema, verifySchema } from "@/validations/auth";
import { AuthHeading, rememberEmail, useAfterSignIn, usePendingEmail } from "./shared";

const CODE_FIELD = "[&_input]:h-12 [&_input]:text-xl [&_input]:tracking-[0.35em]";

const HINT = "rounded-md bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-700";

/** What a demo system says about its emails. Without an inbox it shows the codes itself, which the backend offers only in development. */
export type Demo = { inbox: string | null } | null;

function DemoEmail({ demo, email }: { demo: Demo; email: string }) {
  const { verify: t } = useMessages("auth");
  if (!demo) return null;
  if (!demo.inbox) return email ? <DevCode email={email} /> : null;
  const [before, after] = t.inbox.split("{inbox}");
  return (
    <p className={HINT}>
      {before}
      <a href={demo.inbox} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
        {t.inboxName}
      </a>
      {after}
    </p>
  );
}

function DevCode({ email }: { email: string }) {
  const { verify: t } = useMessages("auth");
  const [code, setCode] = useState<string>();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(async () => {
      if (++tries >= 12) clearInterval(timer);
      const mails = await publicApi.get<{ title: string }[]>("/dev/outbox", { params: { recipient: email } }).catch(() => {
        clearInterval(timer);
        return [];
      });
      const found = mails.map((m) => /\b\d{6}\b/.exec(m.title)?.[0]).find(Boolean);
      if (found) setCode(found);
    }, 1500);
    return () => clearInterval(timer);
  }, [email]);
  return code ? <p className={HINT}>{fill(t.dev, { code })}</p> : null;
}

/** The address is known after the page has started. Text in the other fields has to survive that, so the form is not drawn anew. */
function useKnownEmail(form: { setValue: (name: "email", value: string) => void }) {
  const known = usePendingEmail();
  const { setValue } = form;
  useEffect(() => {
    if (known) setValue("email", known);
  }, [known, setValue]);
  return known;
}

export function VerifyEmail({ demo }: { demo: Demo }) {
  const texts = useMessages("auth");
  const t = texts.verify;
  const common = useMessages("common");
  const enter = useAfterSignIn();
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => verifySchema(common.errors, texts), [common.errors, texts]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", code: "" } });
  const known = useKnownEmail(form);
  const explain = useServerErrors(form);

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      enter(await publicApi.post<AuthResult>("/auth/verify-email", values));
    } catch (e) {
      setError(explain(e));
    }
  });
  const resend = async () => {
    setError(null);
    if (!(await form.trigger("email", { shouldFocus: true }))) return;
    try {
      await publicApi.post("/auth/resend-code", { email: form.getValues("email") });
      toast.success(t.resent);
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <>
      <AuthHeading title={t.title} text={known ? fill(t.text, { email: known }) : t.textUnknown} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <DemoEmail demo={demo} email={known} />
        {!known && <TextField control={form.control} name="email" label={texts.signIn.email} type="email" autoComplete="email" dir="ltr" />}
        <TextField control={form.control} name="code" label={t.code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className={CODE_FIELD} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Spinner />}
          {t.submit}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={resend}>
          {t.resend}
        </Button>
      </form>
    </>
  );
}

export function ForgotPassword() {
  const texts = useMessages("auth");
  const t = texts.forgot;
  const common = useMessages("common");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => emailSchema(common.errors), [common.errors]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "" } });
  const explain = useServerErrors(form);
  const submit = form.handleSubmit(async ({ email }) => {
    setError(null);
    try {
      await publicApi.post("/auth/forgot-password", { email });
      rememberEmail(email);
      router.push("/reset-password");
    } catch (e) {
      setError(explain(e));
    }
  });
  return (
    <>
      <AuthHeading title={t.title} text={t.text} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <TextField control={form.control} name="email" label={texts.signIn.email} type="email" autoComplete="username" dir="ltr" />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Spinner />}
          {t.submit}
        </Button>
      </form>
      <p className="mt-6 text-sm">
        <Link href="/login" className="font-medium text-brand-700 underline-offset-4 hover:underline">
          {t.back}
        </Link>
      </p>
    </>
  );
}

/** Also the first page for new members of staff, who receive a code with their invitation. */
export function ResetPassword({ demo }: { demo: Demo }) {
  const texts = useMessages("auth");
  const t = texts.reset;
  const common = useMessages("common");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => resetSchema(common.errors, texts), [common.errors, texts]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", code: "", newPassword: "" } });
  const known = useKnownEmail(form);
  const explain = useServerErrors(form);
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await publicApi.post("/auth/reset-password", values);
      toast.success(t.done);
      router.replace("/login");
    } catch (e) {
      setError(explain(e));
    }
  });
  return (
    <>
      <AuthHeading title={t.title} text={known ? fill(t.text, { email: known }) : texts.verify.textUnknown} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <DemoEmail demo={demo} email={known} />
        {!known && <TextField control={form.control} name="email" label={texts.signIn.email} type="email" autoComplete="username" dir="ltr" />}
        <TextField control={form.control} name="code" label={texts.verify.code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className={CODE_FIELD} />
        <PasswordField control={form.control} name="newPassword" label={t.password} hint={texts.register.passwordHint} autoComplete="new-password" showLabel={texts.signIn.showPassword} hideLabel={texts.signIn.hidePassword} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Spinner />}
          {t.submit}
        </Button>
      </form>
    </>
  );
}
