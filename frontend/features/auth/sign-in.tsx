"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { FormError, PasswordField, TextField, useServerErrors } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useMessages } from "@/i18n/client";
import { ApiError, mayHaveSession, publicApi, restoreSession } from "@/lib/api";
import { useBrowserValue } from "@/lib/hooks";
import type { AuthResult } from "@/types/api";
import { secondStepSchema, signInSchema } from "@/validations/auth";
import { MfaSetup } from "./mfa-setup";
import { AuthHeading, rememberEmail, useAfterSignIn } from "./shared";

export function SignIn({ next }: { next?: string }) {
  const t = useMessages("auth");
  const enter = useAfterSignIn();
  const [leaving, setLeaving] = useState(false);
  const [challenge, setChallenge] = useState<{ kind: "verify" | "setup"; token: string }>();

  // Somebody who opened a link in an email is often still signed in
  const mayResume = useBrowserValue(mayHaveSession, false) && !leaving;
  const resume = useQuery({ queryKey: ["resume"], queryFn: restoreSession, enabled: mayResume, retry: false, staleTime: Infinity, gcTime: 0 });
  const open = useEffectEvent((result: AuthResult) => enter(result, next));
  useEffect(() => {
    if (resume.data) open(resume.data);
  }, [resume.data]);

  const signedIn = (result: AuthResult) => {
    if (result.status === "AUTHENTICATED") {
      setLeaving(true);
      enter(result, next);
    } else setChallenge({ kind: result.status === "MFA_REQUIRED" ? "verify" : "setup", token: result.challengeToken ?? "" });
  };

  if (mayResume && (resume.isPending || resume.data)) {
    return (
      <p role="status" className="flex items-center gap-3 text-slate">
        <Spinner /> {t.signIn.restoring}
      </p>
    );
  }
  if (challenge?.kind === "verify") return <SecondStep token={challenge.token} onDone={signedIn} onRestart={() => setChallenge(undefined)} />;
  if (challenge?.kind === "setup") {
    return (
      <>
        <AuthHeading title={t.mfa.setupTitle} text={t.mfa.setupText} />
        <MfaSetup post={publicApi.post} setupToken={challenge.token} onDone={(session) => session && signedIn(session)} />
      </>
    );
  }
  return <PasswordStep onDone={signedIn} />;
}

function PasswordStep({ onDone }: { onDone: (result: AuthResult) => void }) {
  const { signIn: t } = useMessages("auth");
  const common = useMessages("common");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => signInSchema(common.errors), [common.errors]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });
  const explain = useServerErrors(form);

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      onDone(await publicApi.post<AuthResult>("/auth/login", values));
    } catch (e) {
      if (e instanceof ApiError && e.code === "EMAIL_NOT_VERIFIED") {
        rememberEmail(values.email);
        await publicApi.post("/auth/resend-code", { email: values.email }).catch(() => null);
        router.push("/verify-email");
        return;
      }
      setError(explain(e));
    }
  });

  return (
    <>
      <AuthHeading title={t.title} text={t.text} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <TextField control={form.control} name="email" label={t.email} type="email" autoComplete="username" dir="ltr" />
        <PasswordField control={form.control} name="password" label={t.password} autoComplete="current-password" showLabel={t.showPassword} hideLabel={t.hidePassword} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting || form.formState.isSubmitSuccessful}>
          {form.formState.isSubmitting && <Spinner />}
          {t.submit}
        </Button>
      </form>
      <p className="mt-5 text-sm">
        <Link href="/forgot-password" className="font-medium text-brand-700 underline-offset-4 hover:underline">
          {t.forgot}
        </Link>
      </p>
      <p className="mt-8 border-t border-line pt-6 text-sm">
        {t.noAccount}{" "}
        <Link href="/register" className="font-medium text-brand-700 underline-offset-4 hover:underline">
          {t.register}
        </Link>
      </p>
    </>
  );
}

function SecondStep({ token, onDone, onRestart }: { token: string; onDone: (result: AuthResult) => void; onRestart: () => void }) {
  const { mfa: t } = useMessages("auth");
  const common = useMessages("common");
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => secondStepSchema(common.errors), [common.errors]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { code: "" } });
  const explain = useServerErrors(form);
  const submit = form.handleSubmit(async ({ code }) => {
    setError(null);
    try {
      onDone(await publicApi.post<AuthResult>("/auth/mfa/verify", { mfaToken: token, code }));
    } catch (e) {
      setError(explain(e));
    }
  });
  return (
    <>
      <AuthHeading title={t.title} text={t.text} />
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <TextField control={form.control} name="code" label={t.code} autoComplete="one-time-code" autoFocus dir="ltr" className="[&_input]:text-lg [&_input]:tracking-[0.2em]" />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Spinner />}
          {t.submit}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={onRestart}>
          {t.restart}
        </Button>
      </form>
    </>
  );
}
