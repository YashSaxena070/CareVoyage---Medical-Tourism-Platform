import { PageIntro } from "@/components/site/section";
import { SiteLink } from "@/components/site/site-link";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/lib/server/request";

export default async function NotFound() {
  const { common: t } = await getDictionary();
  return (
    <div className="pb-12 md:pb-20">
      <PageIntro title={t.errors.notFoundTitle} text={t.errors.notFoundText} model="brain">
        <div className="enter mt-9 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <SiteLink href="/">{t.errors.home}</SiteLink>
          </Button>
          <Button asChild size="lg" variant="outline">
            <SiteLink href="/treatments">{t.nav.treatments}</SiteLink>
          </Button>
        </div>
      </PageIntro>
    </div>
  );
}
