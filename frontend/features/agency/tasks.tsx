"use client";

import { FileTextIcon, HeartPulseIcon, ListTodoIcon, PhoneIcon, PlaneIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactElement } from "react";
import { ActionButton, FormDialog, ReasonDialog } from "@/components/form/action-form";
import { SelectField, TextareaField, TextField } from "@/components/form/fields";
import { Tag } from "@/components/site/tags";
import { Button } from "@/components/ui/button";
import { ApiList } from "@/components/workspace/data-table";
import { PageHead } from "@/components/workspace/page";
import { useAccount } from "@/components/workspace/session";
import { Empty } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { useNow } from "@/hooks/use-now";
import { useUrlState } from "@/hooks/use-url-state";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api } from "@/lib/api";
import { time } from "@/lib/format";
import { staffLabel, staffOptions } from "@/lib/labels";
import { toLocalInput } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { TaskType, TaskView } from "@/types/api";
import { taskSchema } from "@/validations/agency";
import { PatientField, useTeamOptions } from "./shared";

const ICONS: Record<TaskType, LucideIcon> = { GENERAL: ListTodoIcon, CALL: PhoneIcon, DOCUMENT: FileTextIcon, TRAVEL: PlaneIcon, FOLLOW_UP: HeartPulseIcon };

export function TaskDialog({ trigger, task, patient, call }: { trigger: ReactElement; task?: TaskView; patient?: { id: string; name: string }; call?: boolean }) {
  const { errors, optional } = useMessages("common");
  const account = useAccount();
  const when = useWhen();
  const team = useTeamOptions();
  return (
    <FormDialog
      wide
      trigger={trigger}
      title={task ? "Change the task" : patient ? `${call ? "Call" : "New task for"} ${patient.name}` : "New task"}
      schema={taskSchema(errors, when.timeZone)}
      values={{
        patientId: task?.patientId ?? patient?.id ?? "",
        assigneeId: task?.assigneeId ?? account.id,
        type: task?.type ?? (call ? "CALL" : "GENERAL"),
        title: task?.title ?? (call && patient ? `Call ${patient.name}` : ""),
        detail: task?.detail ?? "",
        priority: task?.priority ?? "NORMAL",
        dueAt: task?.dueAt ? toLocalInput(task.dueAt, when.timeZone) : "",
      }}
      onSubmit={(v) => (task ? api.put<TaskView>(`/agency/tasks/${task.id}`, v) : api.post<TaskView>("/agency/tasks", v))}
      submit={task ? "Save" : "Add the task"}
      done={task ? "The task was saved" : "The task was added"}
    >
      {({ control }) => (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField control={control} name="type" label="Kind" options={staffOptions(["GENERAL", "CALL", "DOCUMENT", "TRAVEL", "FOLLOW_UP"])} />
          <SelectField control={control} name="priority" label="Priority" options={staffOptions(["URGENT", "HIGH", "NORMAL", "LOW"])} />
          <div className="sm:col-span-2">
            <TextField control={control} name="title" label="What has to be done?" maxLength={200} />
          </div>
          {!patient && (
            <div className="sm:col-span-2">
              <PatientField control={control} name="patientId" optional={optional} initial={task?.patientId ? { value: task.patientId, label: task.patientName ?? "" } : undefined} />
            </div>
          )}
          <TextField control={control} name="dueAt" type="datetime-local" label={`Due (${when.zone()})`} optional={optional} />
          <SelectField control={control} name="assigneeId" label="Who does it" options={team} />
          <TextareaField control={control} name="detail" label="Details" optional={optional} className="sm:col-span-2" rows={3} maxLength={1000} />
        </div>
      )}
    </FormDialog>
  );
}

export function TaskItem({ task: t, showPatient = true }: { task: TaskView; showPatient?: boolean }) {
  const when = useWhen();
  const now = useNow();
  const Icon = ICONS[t.type];
  const open = t.status === "OPEN" || t.status === "IN_PROGRESS";
  const move = (status: string) => () => api.put(`/agency/tasks/${t.id}/status`, { status });
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-3 py-4">
      <Icon className="mt-1 size-5 shrink-0 text-brand-600" aria-hidden="true" />
      <div className="min-w-56 flex-1">
        <p className="font-medium text-ink-950">
          {t.title}
          {open && t.priority === "HIGH" && <Tag className="ms-2 bg-amber-50 text-amber-700">High priority</Tag>}
          {open && t.priority === "URGENT" && <Tag className="ms-2 bg-red-50 text-red-700">Urgent</Tag>}
        </p>
        <p className="mt-0.5 text-sm leading-6 text-slate">
          {showPatient && t.patientId && (
            <>
              <Link href={`/coordinator/patients/${t.patientId}`} className="font-medium text-brand-700 hover:underline">
                {t.patientName}
              </Link>
              {" · "}
            </>
          )}
          {staffLabel(t.type)}
          {t.assigneeName && ` · ${t.assigneeName}`}
          {t.dueAt && open && <span className={cn(t.overdue && "font-medium text-red-700")}>{` · ${t.overdue ? "Overdue since" : "Due"} ${when.dateTime(t.dueAt)}`}</span>}
          {t.completedAt && ` · Finished ${when.dateTime(t.completedAt)}`}
        </p>
        {t.detail && <p className="mt-1 max-w-2xl text-sm leading-6 whitespace-pre-line">{t.detail}</p>}
        {t.escalatedAt && (
          <p className="mt-1 max-w-2xl text-sm leading-6">
            <span className="font-medium text-red-700">Escalated {when.dateTime(t.escalatedAt)}:</span> {t.escalationReason}
          </p>
        )}
        {t.type === "CALL" && open && t.patientPhone && (
          <p className="mt-1 text-sm">
            <a href={`tel:${t.patientPhone}`} className="font-medium text-brand-700 hover:underline">
              {t.patientPhone}
            </a>
            {t.patientTimeZone && now > 0 && <span className="text-slate"> · It is {time(new Date(now).toISOString(), "en", t.patientTimeZone)} there</span>}
          </p>
        )}
      </div>
      {open ? (
        <div className="flex flex-wrap gap-2">
          <ActionButton size="sm" run={move("DONE")} done="The task is done">
            Done
          </ActionButton>
          {t.status === "OPEN" && (
            <ActionButton size="sm" variant="outline" run={move("IN_PROGRESS")}>
              Start
            </ActionButton>
          )}
          <TaskDialog
            task={t}
            trigger={
              <Button size="sm" variant="ghost">
                Edit
              </Button>
            }
          />
          {!t.escalatedAt && (
            <ReasonDialog
              trigger={
                <Button size="sm" variant="ghost">
                  Escalate
                </Button>
              }
              title={`Escalate: ${t.title}`}
              text="The task becomes urgent and all administrators are informed at once."
              label="Why can it not wait?"
              submit="Escalate"
              onSubmit={(reason) => api.post<TaskView>(`/agency/tasks/${t.id}/escalate`, { reason })}
              done="The administrators were informed"
              max={300}
            />
          )}
          <ActionButton size="sm" variant="ghost" run={move("CANCELLED")} done="The task was cancelled">
            Cancel
          </ActionButton>
        </div>
      ) : (
        <Status value={t.status} />
      )}
    </li>
  );
}

export function TaskList() {
  const url = useUrlState();
  const finished = url.get("status");
  return (
    <>
      <PageHead title="Tasks and calls" text="Your own tasks and those of your patients. Overdue ones stand first.">
        <TaskDialog trigger={<Button>New task</Button>} />
      </PageHead>
      <ApiList<TaskView>
        path="/agency/tasks"
        fixed={{ open: finished ? undefined : true }}
        filters={[
          { name: "status", label: "Status", all: "Open and in progress", options: staffOptions(["OPEN", "IN_PROGRESS", "DONE", "CANCELLED"]) },
          { name: "overdue", label: "Due", all: "Any time", options: [{ value: "true", label: "Overdue" }] },
        ]}
      >
        {(tasks) =>
          tasks.length === 0 ? (
            <Empty title="No tasks here" />
          ) : (
            <ul className="divide-y divide-line sheet rounded-3xl px-5 sm:px-6">
              {tasks.map((t) => (
                <TaskItem key={t.id} task={t} />
              ))}
            </ul>
          )
        }
      </ApiList>
    </>
  );
}
