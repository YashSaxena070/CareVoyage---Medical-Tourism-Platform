import type { Metadata } from "next";
import { JourneyLine } from "@/components/site/journey-line";
import { BulletList, PageIntro, Section } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { how } = await getDictionary();
  return pageMetadata("/how-it-works", how.metaTitle, how.metaText);
}

export default async function HowItWorksPage() {
  const { how: t, common } = await getDictionary();
  return (
    <>
      <PageIntro title={t.title} text={t.text} />
      <Section>
        <JourneyLine steps={t.steps.map((s) => ({ title: s.title, text: s.text, note: s.who }))} />
      </Section>
      <Section tone="mist">
        <h2 className="display text-3xl">{t.rolesTitle}</h2>
        <dl className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-3">
          {t.roles.map((role) => (
            <div key={role.title} className="border-t-2 border-teal-600 pt-4">
              <dt className="text-lg font-semibold">{role.title}</dt>
              <dd className="mt-1.5 leading-7 text-slate">{role.text}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section>
        <div className="grid gap-14 md:grid-cols-2">
          <div>
            <h2 className="display mb-6 text-3xl">{t.moneyTitle}</h2>
            <BulletList items={t.money} />
          </div>
          <div>
            <h2 className="display mb-6 text-3xl">{t.privacyTitle}</h2>
            <p className="leading-7">{t.privacy}</p>
            <p className="mt-4">
              <SiteLink href="/privacy" className="font-medium text-teal-700 underline underline-offset-4">{common.footer.privacy}</SiteLink>
            </p>
          </div>
        </div>
        <div className="mt-14 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <SiteLink href="/consultation">{common.actions.consultation}</SiteLink>
          </Button>
          <Button asChild size="lg" variant="outline">
            <SiteLink href="/compare">{common.actions.compare}</SiteLink>
          </Button>
        </div>
      </Section>
    </>
  );
}
