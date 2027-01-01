import { HospitalIcon, MessagesSquareIcon, UserRoundIcon } from "lucide-react";
import type { Metadata } from "next";
import { CallToAction } from "@/components/site/call-to-action";
import { Bubble } from "@/components/site/decor";
import { JourneyLine } from "@/components/site/journey-line";
import { BulletList, PageIntro, Section } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Words } from "@/components/site/words";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { how } = await getDictionary();
  return pageMetadata("/how-it-works", how.metaTitle, how.metaText);
}

const ROLE_ICONS = [UserRoundIcon, MessagesSquareIcon, HospitalIcon];

export default async function HowItWorksPage() {
  const { how: t, common, home } = await getDictionary();
  return (
    <>
      <PageIntro title={t.title} text={t.text} model="dna" />
      <Section>
        <JourneyLine steps={t.steps.map((s) => ({ title: s.title, text: s.text, note: s.who }))} className="mx-auto max-w-4xl" />
      </Section>
      <Section tone="night">
        <h2 data-reveal="words" className="display text-[2.1rem] text-white! md:text-5xl">
          <Words text={t.rolesTitle} />
        </h2>
        <ul data-reveal="list" className="mt-10 grid gap-3 md:grid-cols-3 md:gap-4">
          {t.roles.map((role, i) => {
            const Icon = ROLE_ICONS[i] ?? UserRoundIcon;
            return (
              <li key={role.title}>
                <div data-tilt="" className="glass-light relative h-full overflow-hidden rounded-[2rem] p-7">
                  <span aria-hidden="true" className="spotlight" />
                  <Bubble night><Icon /></Bubble>
                  <h3 className="mt-6 text-2xl leading-tight font-medium tracking-tight text-white">{role.title}</h3>
                  <p className="mt-3 leading-7 text-white/90">{role.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section>
        <div data-reveal="list" className="grid gap-4 md:grid-cols-2">
          <div className="sheet rounded-[2rem] p-7 sm:p-10">
            <h2 className="display mb-7 text-3xl md:text-4xl">{t.moneyTitle}</h2>
            <BulletList items={t.money} />
          </div>
          <div className="window p-7 sm:p-10">
            <h2 className="display mb-7 text-3xl md:text-4xl">{t.privacyTitle}</h2>
            <p className="text-lg leading-8">{t.privacy}</p>
            <p className="mt-6">
              <SiteLink href="/privacy" className="font-medium text-brand-700 underline underline-offset-4">{common.footer.privacy}</SiteLink>
            </p>
          </div>
        </div>
      </Section>
      <CallToAction title={home.ctaTitle} text={home.ctaText} href="/consultation" label={common.actions.consultation} model="heart">
        <SiteLink href="/compare" className="stage-button stage-button-large min-h-14!">{common.actions.compare}</SiteLink>
      </CallToAction>
    </>
  );
}
