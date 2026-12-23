"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { FormError, TextField, useErrorText, useServerErrors } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useMessages } from "@/i18n/client";
import type { AuthResult, MfaEnableResponse, MfaSetupResponse } from "@/types/api";
import { appCodeSchema } from "@/validations/auth";

interface Props {
  post: <T>(path: string, body?: unknown) => Promise<T>;
  /** Given while signing in, when the role needs a second step and has none yet. */
  setupToken?: string;
  onDone: (session: AuthResult | null) => void;
}

/** Shows the key for an authenticator app, checks the first code and hands out the recovery codes. */
export function MfaSetup({ post, setupToken, onDone }: Props) {
  const texts = useMessages("auth");
  const common = useMessages("common");
  const t = texts.mfa;
  const errorText = useErrorText();
  const [result, setResult] = useState<MfaEnableResponse>();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => appCodeSchema(common.errors, texts), [common.errors, texts]);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { code: "" } });
  const explain = useServerErrors(form);

  // Every call makes a new key, so it must run once and never again in the background
  const setup = useQuery({
    queryKey: ["mfa-setup"],
    queryFn: async () => {
      const { secret, otpauthUri } = await post<MfaSetupResponse>("/auth/mfa/setup", { setupToken: setupToken ?? null });
      const { toDataURL } = await import("qrcode");
      return { secret, image: await toDataURL(otpauthUri, { width: 208, margin: 1, color: { dark: "#0b1f33" } }) };
    },
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });

  if (result) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">{t.recoveryTitle}</h2>
          <p className="mt-1 leading-6 text-slate">{t.recoveryText}</p>
        </div>
        <ul dir="ltr" className="grid grid-cols-2 gap-2 rounded-lg bg-mist p-5 font-mono text-sm">
          {result.recoveryCodes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            onClick={async () => {
              await navigator.clipboard.writeText(result.recoveryCodes.join("\n"));
              setCopied(true);
            }}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            {copied ? t.copied : t.copy}
          </Button>
          <Button onClick={() => onDone(result.session)}>{t.done}</Button>
        </div>
      </div>
    );
  }

  const submit = form.handleSubmit(async ({ code }) => {
    setError(null);
    try {
      setResult(await post<MfaEnableResponse>("/auth/mfa/enable", { setupToken: setupToken ?? null, code }));
    } catch (e) {
      setError(explain(e));
    }
  });
  return (
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      {setup.data ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={setup.data.image} alt={t.qr} width={208} height={208} className="rounded-lg border border-line" />
      ) : (
        setup.isPending && <Skeleton className="size-52" />
      )}
      {setup.data && (
        <p className="text-sm leading-6 text-slate">
          {t.key} <code dir="ltr" className="block font-mono text-[0.9375rem] break-all text-navy-900 select-all">{setup.data.secret.match(/.{1,4}/g)?.join(" ")}</code>
        </p>
      )}
      <TextField control={form.control} name="code" label={t.code} inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className="[&_input]:text-lg [&_input]:tracking-[0.2em]" />
      <FormError>{error ?? (setup.error && errorText(setup.error))}</FormError>
      <Button type="submit" size="lg" disabled={!setup.data || form.formState.isSubmitting}>
        {form.formState.isSubmitting && <Spinner />}
        {t.submit}
      </Button>
    </form>
  );
}
