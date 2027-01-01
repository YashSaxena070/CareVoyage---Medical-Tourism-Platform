import type { Metadata } from "next";
import { CallToAction } from "@/components/site/call-to-action";
import { PageIntro, Section } from "@/components/site/section";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { about } = await getDictionary();
  return pageMetadata("/about", about.metaTitle, about.metaText);
}

export default async function AboutPage() {
  const { about: t, common, home } = await getDictionary();
  return (
    <>
      <PageIntro title={t.title} text={t.text} model="heart" />
      <Section>
        <div data-reveal="list" className="grid gap-4 md:grid-cols-2">
          {t.sections.map((s, i) => (
            <section key={s.title} className={cn("rounded-[2rem] p-8 sm:p-10", i % 3 ? "sheet" : "window")}>
              <h2 className="display text-3xl md:text-4xl">{s.title}</h2>
              <p className="mt-5 text-lg leading-8 text-ink-800">{s.text}</p>
            </section>
          ))}
        </div>
      </Section>
      <CallToAction title={home.ctaTitle} text={home.ctaText} href="/contact" label={common.nav.contact} />
    </>
  );
}
