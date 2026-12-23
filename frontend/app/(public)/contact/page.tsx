import type { Metadata } from "next";
import { Facts, PageIntro, Section } from "@/components/site/section";
import { LeadForm } from "@/features/leads/lead-form";
import { MessagesProvider } from "@/i18n/client";
import { getAgency, getCountries, getVisitor } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { contact } = await getDictionary();
  return pageMetadata("/contact", contact.metaTitle, contact.metaText);
}

export default async function ContactPage() {
  const [{ contact: t, common }, locale, agency, countries, visitor] = await Promise.all([getDictionary(), getLocale(), getAgency(), getCountries(), getVisitor()]);
  return (
    <>
      <PageIntro title={t.title} text={t.text} />
      <Section className="pt-12 md:pt-16">
        <div className="grid gap-16 lg:grid-cols-[1.5fr_0.9fr]">
          <MessagesProvider locale={locale} messages={{ contact: t }}>
            <LeadForm type="CONTACT" treatments={[]} countries={countries.map((c) => c.code)} country={visitor.country} />
          </MessagesProvider>
          <aside>
            <h2 className="text-lg font-semibold">{t.detailsTitle}</h2>
            <Facts
              className="mt-4"
              items={[
                [t.email, <a key="e" href={`mailto:${agency.email}`} className="text-teal-700 underline underline-offset-4">{agency.email}</a>],
                [t.phone, <span key="p" dir="ltr">{agency.phone}</span>],
                [t.address, <span key="a" lang="en">{agency.address}</span>],
              ]}
            />
            <p className="mt-6 text-sm leading-6 text-slate">{common.footer.emergency}</p>
          </aside>
        </div>
      </Section>
    </>
  );
}
