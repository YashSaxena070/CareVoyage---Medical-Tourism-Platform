import type { Metadata } from "next";
import { ReviewCard } from "@/components/site/cards";
import { Pages, pageOf } from "@/components/site/results";
import { PageIntro, Section } from "@/components/site/section";
import { fill } from "@/i18n/text";
import { getReviews } from "@/lib/server/catalogue";
import { pageMetadata } from "@/lib/server/metadata";
import { getDictionary } from "@/lib/server/request";

export async function generateMetadata(): Promise<Metadata> {
  const { stories } = await getDictionary();
  return pageMetadata("/success-stories", stories.metaTitle, stories.metaText);
}

export default async function StoriesPage({ searchParams }: PageProps<"/success-stories">) {
  const page = pageOf((await searchParams).page);
  const [{ stories: t }, result] = await Promise.all([getDictionary(), getReviews({ page, size: 9 })]);
  return (
    <>
      <PageIntro title={t.title} text={t.text} model="heart" />
      <Section>
        {result.items.length === 0 ? (
          <p className="text-slate">{t.none}</p>
        ) : (
          <ul data-reveal="list" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {result.items.map((r) => (
              <li key={r.id}>
                <ReviewCard review={r} ratingLabel={fill(t.rating, { rating: r.rating })} />
              </li>
            ))}
          </ul>
        )}
        <Pages page={result.page} total={result.totalPages} path="/success-stories" params={{}} />
      </Section>
    </>
  );
}
