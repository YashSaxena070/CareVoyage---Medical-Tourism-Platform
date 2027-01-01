"use client";

import { FileTextIcon, UploadIcon } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/form/action-form";
import { useErrorText } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { useAction, useRefresh } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useLocale, useMessages } from "@/i18n/client";
import { fill } from "@/i18n/text";
import { upload } from "@/lib/api";
import { fileSize, number } from "@/lib/format";
import { dayIn } from "@/lib/time";
import { cn } from "@/lib/utils";
import { openDocument } from "@/services/documents";
import type { DocumentType, DocumentView } from "@/types/api";
import { Empty } from "./state";
import { Status } from "./status";

const ACCEPTED = /\.(pdf|jpe?g|png|dcm|dicom)$/i;
const MAX_BYTES = 15 * 1024 * 1024;

export function OpenDocument({ id, filename, label }: { id: string; filename: string; label?: string }) {
  const t = useMessages("workspace").file;
  const open = useAction(() => openDocument(id));
  return (
    <Button variant="outline" size="sm" disabled={open.isPending} onClick={() => open.mutate()} aria-label={label ? `${label}: ${filename}` : fill(t.openNamed, { name: filename })}>
      {label ?? t.open}
    </Button>
  );
}

interface DocumentListProps {
  documents: DocumentView[];
  /** Shows whether the agency has accepted a document. Hospitals only ever receive accepted ones. */
  reviews?: boolean;
  remove?: (id: string) => Promise<unknown>;
  extra?: (document: DocumentView) => ReactNode;
  empty?: ReactNode;
}

/** Files with their type and date. The link to a file is made only when somebody opens it. */
export function DocumentList({ documents, reviews, remove, extra, empty }: DocumentListProps) {
  const t = useMessages("workspace");
  const locale = useLocale();
  const when = useWhen();
  if (documents.length === 0) return typeof empty === "string" || empty === undefined ? <Empty title={empty ?? t.file.none} /> : empty;
  return (
    <ul className="divide-y divide-line">
      {documents.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5">
          <FileTextIcon className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
          <div className="min-w-48 flex-1">
            <p className="font-medium break-all text-ink-950">{d.filename}</p>
            <p className="mt-0.5 text-sm text-slate">
              {[t.documents[d.type], d.reportDate ? fill(t.file.dated, { date: when.date(d.reportDate) }) : fill(t.file.added, { date: when.date(d.uploadedAt) }), d.pageCount && fill(t.file.pages, { count: number(d.pageCount, locale) }), fileSize(d.sizeBytes)]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {reviews && (
              <div className="mt-1.5 text-sm">
                <Status value={d.reviewStatus} label={t.file.review[d.reviewStatus]} />
                {d.reviewReason && (
                  <p dir="auto" className="mt-1 max-w-2xl leading-6">
                    {d.reviewReason}
                  </p>
                )}
                {d.replaced && <p className="mt-0.5 text-slate">{t.file.replaced}</p>}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {extra?.(d)}
            <OpenDocument id={d.id} filename={d.filename} />
            {remove && d.uploadedByPatient && d.category !== "DISCHARGE" && (
              <ConfirmButton
                trigger={
                  <Button variant="ghost" size="sm" aria-label={`${t.file.delete}: ${d.filename}`}>
                    {t.file.delete}
                  </Button>
                }
                title={t.file.deleteTitle}
                text={fill(t.file.deleteText, { name: d.filename })}
                confirm={t.file.delete}
                danger
                onConfirm={() => remove(d.id)}
                done={t.file.deleted}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Sends one file. It is checked for type, size and viruses again on the server. */
export function UploadForm({ path, types, withDate, onUploaded }: { path: string; types: DocumentType[]; withDate?: boolean; onUploaded?: (document: DocumentView) => void }) {
  const texts = useMessages("workspace");
  const t = texts.file;
  const id = useId();
  const { timeZone } = useWhen();
  const refresh = useRefresh();
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<DocumentType>(types[0]);
  const [day, setDay] = useState("");
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const choose = (next: File | undefined) => {
    if (!next) return;
    if (!ACCEPTED.test(next.name)) return setError(t.wrongType);
    if (next.size > MAX_BYTES) return setError(t.tooLarge);
    setError(null);
    setFile(next);
  };
  const send = async () => {
    if (!file) return setError(t.missing);
    const form = new FormData();
    form.set("file", file);
    form.set("type", type);
    if (withDate && day) form.set("reportDate", day);
    setPercent(0);
    setError(null);
    try {
      const document = await upload<DocumentView>(path, form, setPercent);
      setFile(null);
      setDay("");
      if (input.current) input.current.value = "";
      await refresh();
      toast.success(fill(t.done, { name: document.filename }));
      onUploaded?.(document);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPercent(null);
    }
  };

  return (
    // No form element, because the upload can stand inside a larger form. Enter must not send that one.
    <div
      className="grid items-end gap-4 sm:grid-cols-2"
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
    >
      <label
        htmlFor={`${id}f`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          choose(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed border-input bg-mist px-4 py-6 text-center text-sm transition-colors hover:border-brand-600 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 sm:col-span-2",
          over && "border-brand-600 bg-brand-50",
        )}
      >
        <UploadIcon className="mb-1 size-5 text-brand-600" aria-hidden="true" />
        <span className="font-medium break-all text-ink-950">{file ? file.name : `${t.choose} ${t.drop}`}</span>
        <span className="text-slate">{file ? `${fileSize(file.size)} · ${t.change}` : t.limits}</span>
        <input ref={input} id={`${id}f`} type="file" accept=".pdf,.jpg,.jpeg,.png,.dcm,.dicom" className="sr-only" aria-describedby={error ? `${id}e` : undefined} onChange={(e) => choose(e.target.files?.[0])} />
      </label>
      {types.length > 1 && (
        <div className={cn(!withDate && "sm:col-span-2")}>
          <label htmlFor={`${id}t`} className="mb-1.5 block text-sm font-medium">
            {t.type}
          </label>
          <NativeSelect id={`${id}t`} className="w-full" value={type} onChange={(e) => setType(e.target.value as DocumentType)}>
            {types.map((v) => (
              <NativeSelectOption key={v} value={v}>
                {texts.documents[v]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}
      {withDate && (
        <div>
          <label htmlFor={`${id}d`} className="mb-1.5 block text-sm font-medium">
            {t.date}
          </label>
          <Input id={`${id}d`} type="date" max={dayIn(timeZone)} value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
      )}
      <div className="space-y-3 sm:col-span-2">
        {error && (
          <p id={`${id}e`} role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {percent !== null && <Progress value={percent} aria-label={fill(t.sending, { percent })} />}
        <Button type="button" onClick={send} disabled={percent !== null || !file}>
          {percent === null ? t.upload : percent < 100 ? fill(t.sending, { percent }) : t.checking}
        </Button>
      </div>
    </div>
  );
}
