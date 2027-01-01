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
        <p className="enter mt-6 text-sm text-ink-800">
          {fill(legal.updated, { date: date(updated, locale) })}
          {locale !== "en" && ` · ${common.englishOnly}`}
        </p>
      </PageIntro>
      <Section className="pt-10 md:pt-14">
        <div className="sheet mx-auto max-w-4xl rounded-[2rem] p-7 sm:p-12 md:p-16">
          {agency.demo && (
            <p lang="en" className="mb-8 rounded-2xl bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-700">
              Template text for a demonstration website. Have it reviewed by a lawyer before launch.
            </p>
          )}
          <div lang="en" dir="ltr" className="prose-text text-start text-lg [&>h2:first-child]:mt-0">
            {children}
          </div>
        </div>
      </Section>
    </>
  );
}
