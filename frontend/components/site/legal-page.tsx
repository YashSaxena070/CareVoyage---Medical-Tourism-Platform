import type { ReactNode } from "react";
import { fill } from "@/i18n/text";
import { date } from "@/lib/format";
import { getAgency } from "@/lib/server/catalogue";
import { getDictionary, getLocale } from "@/lib/server/request";
import { PageIntro, Section } from "./section";

/** Legal texts exist in English only, so that there is one binding version. */
export async function LegalPage({ title, text, updated, children }: { title: string; text: string; updated: string; children: ReactNode }) {
  const [{ legal, common }, locale, agency] = await Promise.all([getDictionary(), getLocale(), getAgency()]);
  return (
    <>
      <PageIntro title={title} text={text}>
        <p className="mt-5 text-sm text-slate">
          {fill(legal.updated, { date: date(updated, locale) })}
          {locale !== "en" && ` · ${common.englishOnly}`}
        </p>
      </PageIntro>
      <Section className="pt-6 md:pt-10">
        {agency.demo && (
          <p lang="en" className="mt-6 max-w-[68ch] rounded-md bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-700">
            Template text for a demonstration website. Have it reviewed by a lawyer before launch.
          </p>
        )}
        <div lang="en" dir="ltr" className="prose-text text-start">
          {children}
        </div>
      </Section>
    </>
  );
}
