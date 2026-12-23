"use client";

import { FormDialog } from "@/components/form/action-form";
import { SelectField, TextareaField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { ApiList } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Empty } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { languageName } from "@/lib/format";
import { staffLabel, staffOptions } from "@/lib/labels";
import type { LeadView } from "@/types/api";
import { leadSchema } from "@/validations/agency";

const STATES = ["NEW", "CONTACTED", "CONVERTED", "CLOSED"];

function LeadCard({ lead: l }: { lead: LeadView }) {
  const { errors, optional } = useMessages("common");
  const when = useWhen();
  return (
    <article className="rounded-xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="text-lg font-semibold">{l.fullName}</h2>
          <p className="mt-1 text-sm leading-6 text-slate">
            {[l.type === "CONSULTATION" ? "Asks for a consultation" : "Contact form", l.treatmentName, l.countryName, languageName(l.preferredLanguage), when.dateTime(l.createdAt)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Status value={l.status} label={l.status === "CONVERTED" ? "Has registered" : undefined} />
      </div>
      <p dir="auto" className="mt-4 max-w-3xl leading-7 whitespace-pre-line">
        {l.message}
      </p>
      {l.staffNote && (
        <p className="mt-4 rounded-lg bg-mist px-4 py-3 text-sm leading-6">
          <span className="font-medium">Note{l.handledByName && ` by ${l.handledByName}`}:</span> {l.staffNote}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <FormDialog
          trigger={<Button variant="outline">Update</Button>}
          title={`Enquiry of ${l.fullName}`}
          schema={leadSchema(errors)}
          values={{ status: l.status === "NEW" ? "CONTACTED" : l.status, staffNote: l.staffNote ?? "" }}
          onSubmit={(v) => api.put<LeadView>(`/agency/leads/${l.id}`, v)}
          submit="Save"
          done="The enquiry was updated"
        >
          {({ control }) => (
            <>
              <SelectField control={control} name="status" label="Status" options={STATES.map((s) => ({ value: s, label: s === "CONVERTED" ? "Has registered" : staffLabel(s) }))} />
              <TextareaField control={control} name="staffNote" label="Note for the team" optional={optional} rows={4} maxLength={1000} />
            </>
          )}
        </FormDialog>
        <Button asChild variant="ghost">
          <a href={`mailto:${l.email}`}>{l.email}</a>
        </Button>
        {l.phone && (
          <Button asChild variant="ghost">
            <a href={`tel:${l.phone}`}>{l.phone}</a>
          </Button>
        )}
      </div>
    </article>
  );
}

export function LeadList() {
  return (
    <>
      <PageHead title="Website enquiries" text="People who wrote through the website and have no account yet. Ask for medical records only after they have registered." />
      <ApiList<LeadView> path="/agency/leads" search="Name or email" size={10} filters={[{ name: "status", label: "Status", all: "Every status", options: staffOptions(STATES) }]}>
        {(leads) =>
          leads.length === 0 ? (
            <Empty title="No enquiry matches" />
          ) : (
            <div className="space-y-5">
              {leads.map((l) => (
                <LeadCard key={l.id} lead={l} />
              ))}
            </div>
          )
        }
      </ApiList>
    </>
  );
}
