import type { Metadata } from "next";
import { PageIntro, Section } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { about } = await getDictionary();
  return pageMetadata("/about", about.metaTitle, about.metaText);
}

export default async function AboutPage() {
  const { about: t, common } = await getDictionary();
  return (
    <>
      <PageIntro title={t.title} text={t.text} />
      <Section>
        <div className="grid gap-x-16 gap-y-12 md:grid-cols-2">
          {t.sections.map((s) => (
            <section key={s.title}>
              <h2 className="display text-2xl">{s.title}</h2>
              <p className="mt-3 leading-7 text-navy-800">{s.text}</p>
            </section>
          ))}
        </div>
        <Button asChild size="lg" className="mt-14">
          <SiteLink href="/contact">{common.nav.contact}</SiteLink>
        </Button>
      </Section>
    </>
  );
}
