import type { Metadata } from "next";
import { MoreLink } from "@/components/site/cards";
import { JsonLd } from "@/components/site/json-ld";
import { PageIntro, Section } from "@/components/site/section";
import { FaqSearch } from "@/features/faq/faq-search";
import { getAgency, getFaqs } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { faq } = await getDictionary();
  return pageMetadata("/faq", faq.metaTitle, faq.metaText);
}

export default async function FaqPage() {
  const [{ faq: t, common }, locale, faqs, agency] = await Promise.all([getDictionary(), getLocale(), getFaqs(), getAgency()]);
  const names: Record<string, string> = t.categories;
  const groups = [...new Set(faqs.map((f) => f.category))].map((category) => ({ title: names[category] ?? category, items: faqs.filter((f) => f.category === category) }));
  return (
    <>
      {!agency.demo && (
        <JsonLd data={{ "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} />
      )}
      <PageIntro title={t.title} text={t.text} model="brain" />
      <Section className="pt-10 md:pt-12">
        <FaqSearch groups={groups} label={t.searchLabel} none={t.none} note={locale === "en" ? undefined : common.englishOnly} />
        <div className="mt-12">
          <MoreLink href="/contact">{t.more}</MoreLink>
        </div>
      </Section>
    </>
  );
}
