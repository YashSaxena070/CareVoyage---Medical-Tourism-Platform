import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Section } from "@/components/site/section";
import { one } from "@/components/site/results";
import { Button } from "@/components/ui/button";
import { LeadForm } from "@/features/leads/lead-form";
import { modelOf } from "@/features/organ/atlas";
import { MessagesProvider } from "@/i18n/client";
import { specialtyName, treatmentName } from "@/i18n/names";
import { getCountries, getDoctors, getHospitals, getTreatments, getVisitor } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary, getLocale } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { contact } = await getDictionary();
  return pageMetadata("/consultation", contact.consultationMetaTitle, contact.consultationMetaText);
}

export default async function ConsultationPage({ searchParams }: PageProps<"/consultation">) {
  const query = await searchParams;
  const [hospital, doctor, wanted] = [one(query.hospital), one(query.doctor), one(query.treatment)];
  const [{ contact: t, common, catalogue, how }, locale, countries, visitor, treatments, hospitals, doctors] = await Promise.all([
    getDictionary(), getLocale(), getCountries(), getVisitor(), getTreatments(), hospital ? getHospitals({ size: 60 }) : null, doctor ? getDoctors({ size: 60 }) : null,
  ]);
  const about = hospitals?.items.find((h) => h.slug === hospital)?.name ?? doctors?.items.find((d) => d.slug === doctor)?.fullName;
  const wantedCard = treatments.items.find((x) => x.slug === wanted);
  return (
    <>
      <PageIntro title={t.consultationTitle} text={t.consultationText} model={wantedCard ? modelOf(wantedCard.specialtySlug, wantedCard.slug) : "heart"} />
      <Section className="pt-10 md:pt-14">
        <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[1.55fr_0.85fr]">
          <div className="sheet rounded-[2rem] p-6 shadow-float sm:p-10">
            <MessagesProvider locale={locale} messages={{ contact: t }}>
              <LeadForm
                type="CONSULTATION"
                treatments={treatments.items.map((x) => ({ value: x.slug, label: treatmentName(catalogue, x.slug, x.name), hint: specialtyName(catalogue, x.specialtySlug, x.specialtyName), keywords: [x.name] }))}
                countries={countries.map((c) => c.code)}
                country={visitor.country}
                treatment={wantedCard?.slug}
                about={about}
              />
            </MessagesProvider>
          </div>
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="window p-7 sm:p-8">
              <h2 className="display text-2xl">{t.accountTitle}</h2>
              <p className="mt-3 leading-7 text-ink-800">{t.accountText}</p>
              <Button asChild variant="outline" className="mt-6">
                <Link href="/register">{common.actions.register}</Link>
              </Button>
            </div>
            <div className="timeline px-2 ps-11!">
              <div aria-hidden="true" className="timeline-line start-3! inset-y-3!">
                <span className="fill" />
                <span className="dot" />
              </div>
              <ol className="gap-6! pt-2">
                {how.steps.slice(0, 4).map((s) => (
                  <li key={s.title}>
                    <p className="font-medium text-ink-950">{s.title}</p>
                    <p className="mt-0.5 leading-6 text-slate">{s.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      </Section>
    </>
  );
}
