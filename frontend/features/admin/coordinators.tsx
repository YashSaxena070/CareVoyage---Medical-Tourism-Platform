"use client";

import Link from "next/link";
import { FormDialog } from "@/components/form/action-form";
import { ChecksField } from "@/components/form/choices";
import { CheckboxField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { DataTable, RowActions, Stacked } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { Loaded } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useApi } from "@/hooks/use-api";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { languageName, number } from "@/lib/format";
import { languageOptions, SPOKEN_LANGUAGES } from "@/lib/labels";
import type { CoordinatorView } from "@/types/api";
import { coordinatorSchema } from "@/validations/admin";
import { Meter } from "./charts";

const stateOf = (c: CoordinatorView) =>
  !c.active ? { value: "INACTIVE", label: "Account closed" } : !c.joined ? { value: "PENDING", label: "Invitation not accepted yet" } : c.available ? { value: "ACTIVE", label: "Takes new patients" } : { value: "PENDING", label: "Takes no new patients" };

function ChangeDialog({ coordinator: c }: { coordinator: CoordinatorView }) {
  const { errors } = useMessages("common");
  return (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm" aria-label={`Change ${c.fullName}`}>
          Change
        </Button>
      }
      title={c.fullName}
      text="The automatic assignment looks at the language of the patient, the availability and the free places."
      schema={coordinatorSchema(errors)}
      values={{ languages: c.languages, maxActivePatients: String(c.maxActivePatients), available: c.available }}
      onSubmit={(v) => api.put<CoordinatorView>(`/admin/coordinators/${c.id}`, v)}
      submit="Save"
      done="The coordinator was changed"
    >
      {({ control }) => (
        <>
          <TextField control={control} name="maxActivePatients" label="Patients at the same time, at most" inputMode="numeric" />
          <ChecksField control={control} name="languages" label="Languages" options={languageOptions(SPOKEN_LANGUAGES)} />
          <CheckboxField control={control} name="available" label="Takes new patients" />
        </>
      )}
    </FormDialog>
  );
}

export function Coordinators() {
  const query = useApi<CoordinatorView[]>("/admin/coordinators");
  return (
    <>
      <PageHead title="Coordinators" text="Who looks after how many patients. You can give a single patient to somebody else on the page of the patient.">
        <Button asChild variant="outline">
          <Link href="/coordinator/patients?unassigned=true">Patients without a coordinator</Link>
        </Button>
        <Button asChild>
          <Link href="/admin/users/new?role=AGENCY_COORDINATOR">Invite a coordinator</Link>
        </Button>
      </PageHead>
      <Loaded query={query}>
        {(coordinators) => (
          <DataTable
            label="Coordinators"
            rows={coordinators}
            empty="No coordinators yet"
            columns={[
              { head: "Coordinator", cell: (c) => <Stacked main={<span className="font-semibold text-navy-950">{c.fullName}</span>} sub={c.email} /> },
              { head: "Languages", cell: (c) => c.languages.map((l) => languageName(l)).join(", ") },
              { head: "Patients", cell: (c) => <Meter label={`Patients of ${c.fullName}`} value={c.activePatients} max={c.maxActivePatients} />, className: "min-w-44" },
              { head: "Open tasks", cell: (c) => <Stacked main={number(c.openTasks)} sub={c.overdueTasks > 0 && <span className="text-red-700">{number(c.overdueTasks)} overdue</span>} /> },
              { head: "Status", cell: (c) => <Status {...stateOf(c)} /> },
              { head: "Action", end: true, cell: (c) => <RowActions>{c.active && <ChangeDialog coordinator={c} />}</RowActions> },
            ]}
          />
        )}
      </Loaded>
    </>
  );
}
