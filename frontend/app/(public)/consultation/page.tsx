import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Section } from "@/components/site/section";
import { one } from "@/components/site/results";
import { Button } from "@/components/ui/button";
import { LeadForm } from "@/features/leads/lead-form";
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
  return (
    <>
      <PageIntro title={t.consultationTitle} text={t.consultationText} />
      <Section className="pt-12 md:pt-16">
        <div className="grid gap-16 lg:grid-cols-[1.5fr_0.9fr]">
          <MessagesProvider locale={locale} messages={{ contact: t }}>
            <LeadForm
              type="CONSULTATION"
              treatments={treatments.items.map((x) => ({ value: x.slug, label: treatmentName(catalogue, x.slug, x.name), hint: specialtyName(catalogue, x.specialtySlug, x.specialtyName), keywords: [x.name] }))}
              countries={countries.map((c) => c.code)}
              country={visitor.country}
              treatment={treatments.items.find((x) => x.slug === wanted)?.slug}
              about={about}
            />
          </MessagesProvider>
          <aside className="space-y-6">
            <div className="rounded-2xl bg-mist p-7">
              <h2 className="text-lg font-semibold">{t.accountTitle}</h2>
              <p className="mt-2 leading-7 text-slate">{t.accountText}</p>
              <Button asChild variant="outline" className="mt-5 bg-white">
                <Link href="/register">{common.actions.register}</Link>
              </Button>
            </div>
            <ol className="relative space-y-5 px-1">
              <span aria-hidden="true" className="absolute start-[0.5625rem] top-2 bottom-6 w-0.5 bg-teal-100" />
              {how.steps.slice(0, 4).map((s) => (
                <li key={s.title} className="relative ps-8">
                  <span aria-hidden="true" className="absolute start-0 top-1.5 size-3 rounded-full border-2 border-teal-600 bg-white" />
                  <p className="font-semibold">{s.title}</p>
                  <p className="leading-6 text-slate">{s.text}</p>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </Section>
    </>
  );
}
