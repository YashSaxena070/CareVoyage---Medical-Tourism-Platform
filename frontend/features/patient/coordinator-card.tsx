"use client";

import Link from "next/link";
import { Monogram } from "@/components/site/monogram";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { useApi } from "@/hooks/use-api";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { joined, languageName } from "@/lib/format";
import type { CoordinatorCard as Card } from "@/types/api";

function Contact({ card }: { card: Card }) {
  return (
    <p className="flex flex-wrap gap-x-4 text-sm leading-6">
      <a dir="ltr" className="font-medium text-brand-700 hover:underline" href={`tel:${card.supportPhone.replace(/[^+\d]/g, "")}`}>
        {card.supportPhone}
      </a>
      <a dir="ltr" className="font-medium break-all text-brand-700 hover:underline" href={`mailto:${card.supportEmail}`}>
        {card.supportEmail}
      </a>
    </p>
  );
}

export function CoordinatorCard({ writeLink }: { writeLink?: boolean }) {
  const t = useMessages("patient").overview;
  const locale = useLocale();
  const query = useApi<Card>("/patient/coordinator");
  return (
    <Panel title={t.coordinator}>
      <Loaded query={query}>
        {(card) =>
          card.fullName ? (
            <div className="flex flex-wrap items-center gap-5">
              <Monogram name={card.fullName} />
              <div className="min-w-0 flex-1 basis-52 text-sm leading-6">
                <p className="text-base font-semibold">{card.fullName}</p>
                <p className="text-slate">{fill(t.speaks, { languages: joined(card.languages.map((l) => languageName(l, locale)), locale) })}</p>
                {!card.available && <p className="text-slate">{t.away}</p>}
                <Contact card={card} />
              </div>
              {writeLink && (
                <Button asChild variant="outline">
                  <Link href="/patient/messages">{t.write}</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-xl">
                <p className="leading-7 text-slate">{t.coordinatorNone}</p>
                <Contact card={card} />
              </div>
              {writeLink && (
                <Button asChild variant="outline">
                  <Link href="/patient/messages">{t.write}</Link>
                </Button>
              )}
            </div>
          )
        }
      </Loaded>
    </Panel>
  );
}
