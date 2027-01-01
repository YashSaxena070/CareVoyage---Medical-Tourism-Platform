import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getDictionary, getLocale, hasSession } from "@/lib/server/request";
import { CURRENCIES, getAgency, getCountries, getVisitor } from "@/lib/server/catalogue";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import { SiteLink } from "./site-link";
import { LanguageMenu, VisitorMenu } from "./visitor-menu";

export async function SiteHeader() {
  const [{ common: t }, locale, visitor, countries, agency, signedIn] = await Promise.all([
    getDictionary(),
    getLocale(),
    getVisitor(),
    getCountries(),
    getAgency(),
    hasSession(),
  ]);
  const main = [
    { href: "/treatments", label: t.nav.treatments },
    { href: "/compare", label: t.nav.compare },
    { href: "/hospitals", label: t.nav.hospitals },
    { href: "/doctors", label: t.nav.doctors },
    { href: "/how-it-works", label: t.nav.how },
  ];
  const more = [
    { href: "/success-stories", label: t.nav.stories },
    { href: "/faq", label: t.nav.faq },
    { href: "/about", label: t.nav.about },
    { href: "/contact", label: t.nav.contact },
  ];
  // The sign-in page forwards people who still have a session
  const account = { href: "/login", label: signedIn ? t.actions.account : t.actions.signIn };

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg"
      >
        {t.skip}
      </a>
      <div className="no-print text-[0.8125rem] text-ink-800">
        <div className="page-width flex min-h-9 flex-wrap items-center justify-between gap-x-6">
          <p className="py-1 leading-snug">{agency.demo ? t.demoBanner : t.footer.emergency}</p>
          <div className="-mx-2 flex items-center">
            <VisitorMenu key={visitor.country + visitor.currency} countries={countries.map(({ code, currency }) => ({ code, currency }))} currencies={CURRENCIES} {...visitor} />
            <LanguageMenu key={locale} />
          </div>
        </div>
      </div>
      <header className="no-print pointer-events-none sticky top-0 z-40 px-5 pt-3">
        <div className="site-bar pointer-events-auto mx-auto flex h-14 w-full max-w-[82rem] items-center justify-between gap-4 rounded-full ps-5 pe-2">
          <SiteLink href="/" aria-label="CareVoyage" className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Logo />
          </SiteLink>
          <NavLinks items={main} label={t.nav.main} />
          <div className="flex items-center gap-1.5">
            <Button asChild variant="ghost" className="hidden md:inline-flex">
              <Link href={account.href}>{account.label}</Link>
            </Button>
            <Button asChild className="hidden sm:inline-flex">
              <SiteLink href="/consultation">{t.actions.consultation}</SiteLink>
            </Button>
            <MobileMenu items={[...main, ...more]} account={account} />
          </div>
        </div>
      </header>
    </>
  );
}
