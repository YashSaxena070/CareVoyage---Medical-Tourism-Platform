"use client";

import { StarIcon } from "lucide-react";
import { ActionButton } from "@/components/form/action-form";
import { DemoTag } from "@/components/site/tags";
import { ApiList } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Empty } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useWhen } from "@/hooks/use-when";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ReviewStatus, ReviewView } from "@/types/api";

const STATES: Record<ReviewStatus, string> = { PENDING: "Waiting", PUBLISHED: "On the website", REJECTED: "Not published" };

const Stars = ({ rating }: { rating: number }) => (
  <span role="img" aria-label={`${rating} of 5 stars`} className="flex gap-0.5">
    {[1, 2, 3, 4, 5].map((n) => (
      <StarIcon key={n} className={cn("size-4", n <= rating ? "fill-chart-2 text-chart-2" : "text-line")} aria-hidden="true" />
    ))}
  </span>
);

function Review({ review: r }: { review: ReviewView }) {
  const when = useWhen();
  const move = (publish: boolean) => () => api.post<ReviewView>(`/admin/reviews/${r.id}/moderate`, { publish });
  return (
    <article className="rounded-xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <Stars rating={r.rating} />
          <h2 className="mt-2 text-lg font-semibold" dir="auto">
            {r.title}
          </h2>
          <p className="mt-1 text-sm text-slate">{[r.displayName, r.countryName, r.hospitalName, r.treatmentName, when.date(r.createdAt)].filter(Boolean).join(" · ")}</p>
        </div>
        {r.publishConsent ? <Status value={r.status} label={STATES[r.status]} /> : <Status value="PRIVATE" label="Private feedback" tone="quiet" />}
      </div>
      <p className="mt-4 max-w-3xl leading-7 whitespace-pre-line" dir="auto">
        {r.body}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {r.publishConsent ? (
          <>
            {r.status !== "PUBLISHED" && (
              <ActionButton run={move(true)} done="The website shows the review now">
                Publish
              </ActionButton>
            )}
            {r.status !== "REJECTED" && (
              <ActionButton variant="outline" run={move(false)} done="The website does not show the review">
                {r.status === "PUBLISHED" ? "Take off the website" : "Do not publish"}
              </ActionButton>
            )}
          </>
        ) : (
          <p className="text-sm text-slate">The patient did not agree to a publication. It counts for the average only.</p>
        )}
        {r.demo && <DemoTag>Fictional</DemoTag>}
      </div>
    </article>
  );
}

export const Reviews = () => (
  <>
    <PageHead title="Patient reviews" text="Never change the words of a patient. Leave out reviews that name other people or give medical advice." />
    <ApiList<ReviewView>
      path="/admin/reviews"
      filters={[{ name: "status", label: "Status", all: "Every status", options: (Object.keys(STATES) as ReviewStatus[]).map((value) => ({ value, label: STATES[value] })) }]}
    >
      {(rows) =>
        rows.length === 0 ? (
          <Empty title="No review matches" />
        ) : (
          <div className="space-y-5">
            {rows.map((r) => (
              <Review key={r.id} review={r} />
            ))}
          </div>
        )
      }
    </ApiList>
  </>
);
