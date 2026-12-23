"use client";

import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";

export default function PublicError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useMessages("common");
  return (
    <div className="page-width py-28 text-center">
      <h1 className="display text-4xl">{t.errors.title}</h1>
      <p className="mt-4 text-lg text-slate">{t.errors.text}</p>
      <Button className="mt-8" onClick={reset}>
        {t.retry}
      </Button>
    </div>
  );
}
