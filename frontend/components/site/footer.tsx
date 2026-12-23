import { fill } from "@/i18n/text";
import { getAgency } from "@/lib/server/catalogue";
import { getDictionary } from "@/lib/server/request";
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
    <footer className="no-print mt-auto bg-navy-950 text-white/75">
      <div className="page-width grid gap-12 py-16 lg:grid-cols-[1.4fr_2fr]">
        <div>
          <Logo light />
          <p className="mt-5 max-w-md text-sm leading-6">{t.footer.text}</p>
          <p className="mt-5 text-sm">
            <a href={`mailto:${agency.email}`} className="text-white underline underline-offset-4 hover:text-teal-300">
              {agency.email}
            </a>
            <br />
            <span dir="ltr">{agency.phone}</span>
          </p>
        </div>
        <div className="grid gap-8 sm:grid-cols-3">
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-sm font-semibold text-white">{column.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map(([href, label]) => (
                  <li key={href}>
                    <SiteLink href={href} className="hover:text-white hover:underline hover:underline-offset-4">
                      {label}
                    </SiteLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="page-width flex flex-wrap justify-between gap-x-10 gap-y-2 pt-6 pb-24 text-xs leading-5">
          <p>{fill(t.footer.rights, { year: new Date().getFullYear(), name: agency.name })}</p>
          <p className="max-w-2xl">{t.footer.emergency}</p>
        </div>
      </div>
    </footer>
  );
}
