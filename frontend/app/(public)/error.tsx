"use client";

import { PageIntro } from "@/components/site/section";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/client";

export default function PublicError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useMessages("common");
  return (
    <div className="pb-12 md:pb-20">
      <PageIntro title={t.errors.title} text={t.errors.text} model="dna">
        <Button size="lg" className="enter mt-9" onClick={reset}>
          {t.retry}
        </Button>
      </PageIntro>
    </div>
  );
}
