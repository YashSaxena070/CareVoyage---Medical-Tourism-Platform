import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/server/request";

export default async function NotFound() {
  const { common: t } = await getDictionary();
  return (
    <div className="page-width py-28 text-center">
      <h1 className="display text-4xl">{t.errors.notFoundTitle}</h1>
      <p className="mt-4 text-lg text-slate">{t.errors.notFoundText}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <SiteLink href="/">{t.errors.home}</SiteLink>
        </Button>
        <Button asChild variant="outline">
          <SiteLink href="/treatments">{t.nav.treatments}</SiteLink>
        </Button>
      </div>
    </div>
  );
}
