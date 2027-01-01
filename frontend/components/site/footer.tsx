import { MailIcon, PhoneIcon } from "lucide-react";
import { soft } from "@/i18n/names";
import { fill } from "@/i18n/text";
import { getAgency } from "@/lib/server/catalogue";
import { getDictionary } from "@/lib/server/request";
import { Bubble, Orbs } from "./decor";
import { Logo } from "./logo";
import { SiteLink } from "./site-link";

export async function SiteFooter() {
  const [{ common: t }, agency] = await Promise.all([getDictionary(), getAgency()]);
  const columns = [
    {
      title: t.footer.explore,
      links: [
        ["/treatments", t.nav.treatments],
        ["/compare", t.nav.compare],
        ["/hospitals", t.nav.hospitals],
        ["/doctors", t.nav.doctors],
        ["/success-stories", t.nav.stories],
      ],
    },
    {
      title: t.footer.company,
      links: [
        ["/how-it-works", t.nav.how],
        ["/about", t.nav.about],
        ["/faq", t.nav.faq],
        ["/contact", t.nav.contact],
      ],
    },
    {
      title: t.footer.legal,
      links: [
        ["/privacy", t.footer.privacy],
        ["/terms", t.footer.terms],
        ["/medical-disclaimer", t.footer.disclaimer],
      ],
    },
  ];
  return (
    <footer className="no-print mt-auto px-2 pt-3 pb-2 sm:px-3 sm:pb-3">
      <div className="window bg-[linear-gradient(165deg,#f2f3ff,#dcdfff_55%,#cdd1ff)]!">
        <Orbs />
        <div className="page-width pt-14 md:pt-20">
          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1.15fr_1fr]">
            <div>
              <Logo />
              <p className="mt-5 max-w-lg leading-7 text-ink-800">{t.footer.text}</p>
              <ul className="mt-8 space-y-4">
                <li className="flex items-center gap-4">
                  <Bubble><MailIcon /></Bubble>
                  <a href={`mailto:${agency.email}`} className="min-w-0 rounded-md text-xl font-medium tracking-tight break-words text-ink-950 underline decoration-brand-400 decoration-1 underline-offset-6 outline-none hover:text-brand-700 focus-visible:ring-3 focus-visible:ring-ring/60 sm:text-3xl">
                    {agency.email}
                  </a>
                </li>
                <li className="flex items-center gap-4">
                  <Bubble><PhoneIcon /></Bubble>
                  <span dir="ltr" className="text-xl font-medium tracking-tight text-ink-950 tabular-nums sm:text-3xl">{agency.phone}</span>
                </li>
              </ul>
            </div>
            <div className="grid gap-8 sm:grid-cols-3">
              {columns.map((column) => (
                <nav key={column.title} aria-label={column.title}>
                  <h2 className="text-sm text-ink-700">{column.title}</h2>
                  <ul className="mt-4 space-y-2.5">
                    {column.links.map(([href, label]) => (
                      <li key={href}>
                        <SiteLink href={href} className="rounded-sm text-ink-950 underline decoration-transparent underline-offset-4 outline-none transition-colors hover:text-brand-700 hover:decoration-current focus-visible:ring-3 focus-visible:ring-ring/60">
                          {soft(label)}
                        </SiteLink>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>
          <div className="mt-14 flex flex-wrap justify-between gap-x-10 gap-y-2 border-t border-brand-300/60 pt-6 text-sm leading-6 text-ink-800">
            <p>{fill(t.footer.rights, { year: new Date().getFullYear(), name: agency.name })}</p>
            <p className="max-w-2xl">{t.footer.emergency}</p>
          </div>
        </div>
        {/* The name grows out of the lower edge */}
        <p aria-hidden="true" dir="ltr" className="mt-6 -mb-[0.2em] text-center text-[clamp(4rem,19vw,19rem)] leading-[0.95] font-medium tracking-[-0.07em] whitespace-nowrap select-none md:-mb-[0.24em]">
          <span className="bg-[linear-gradient(180deg,#fff,rgb(255_255_255/0.15))] bg-clip-text [-webkit-text-fill-color:transparent]">CareVoyage</span>
        </p>
      </div>
    </footer>
  );
}
