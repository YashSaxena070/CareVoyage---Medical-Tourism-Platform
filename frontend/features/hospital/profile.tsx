"use client";

import { ImagePlusIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ActionButton, ConfirmButton, FormDialog } from "@/components/form/action-form";
import { TextField, useErrorText } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, RowActions } from "@/components/workspace/data-table";
import { PageHead, Panel } from "@/components/workspace/page";
import { Empty, Loaded, PageSkeleton } from "@/components/workspace/state";
import { Status } from "@/components/workspace/status";
import { HospitalForm } from "@/features/profiles/hospital-form";
import { PrivatePhoto, ProfileNotice } from "@/features/profiles/shared";
import { useApi, useRefresh } from "@/hooks/use-api";
import { useWhen } from "@/hooks/use-when";
import { useMessages } from "@/i18n/client";
import { api, upload } from "@/lib/api";
import type { AccreditationView, HospitalProfileView, ImageView } from "@/types/api";
import { accreditationSchema } from "@/validations/staff";

const MAX_PHOTOS = 8;

function PhotoUpload() {
  const id = useId();
  const refresh = useRefresh();
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!file) return setError("Choose a photo.");
    if (!caption.trim()) return setError("Describe the photo in a few words.");
    const form = new FormData();
    form.set("file", file);
    form.set("caption", caption.trim());
    setBusy(true);
    setError(null);
    try {
      await upload<ImageView>("/hospital/images", form);
      setFile(null);
      setCaption("");
      if (input.current) input.current.value = "";
      await refresh();
      toast.success("The photo was added");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      method="post"
      className="mt-6 grid items-end gap-4 border-t border-line pt-6 sm:grid-cols-[1fr_1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div>
        <label htmlFor={`${id}f`} className="mb-1.5 block text-sm font-medium">
          Photo, JPG or PNG
        </label>
        <Input ref={input} id={`${id}f`} type="file" accept=".jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      <div>
        <label htmlFor={`${id}c`} className="mb-1.5 block text-sm font-medium">
          What it shows
        </label>
        <Input id={`${id}c`} value={caption} maxLength={200} placeholder="Patient room on the third floor" onChange={(e) => setCaption(e.target.value)} />
      </div>
      <Button type="submit" variant="outline" disabled={busy}>
        <ImagePlusIcon aria-hidden="true" />
        Add
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-700 sm:col-span-3">
          {error}
        </p>
      )}
    </form>
  );
}

function Photos({ images }: { images: ImageView[] }) {
  return (
    <Panel title="Photos" text={`Up to ${MAX_PHOTOS} photos without patients. The first one stands at the top of your page.`}>
      {images.length === 0 ? (
        <Empty title="No photos yet" text="The website shows a drawing until you add one." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {images.map((image) => (
            <li key={image.id} className="overflow-hidden rounded-lg border border-line">
              <div className="aspect-3/2 bg-mist">
                <PrivatePhoto path={`/hospital/images/${image.id}`} alt={image.caption ?? ""} />
              </div>
              <div className="flex items-start justify-between gap-3 p-3">
                <p className="text-sm leading-5">{image.caption}</p>
                <ConfirmButton
                  trigger={
                    <Button variant="ghost" size="xs" aria-label={`Remove the photo: ${image.caption}`}>
                      Remove
                    </Button>
                  }
                  title="Remove this photo?"
                  confirm="Remove"
                  danger
                  onConfirm={() => api.delete(`/hospital/images/${image.id}`)}
                  done="The photo was removed"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {images.length < MAX_PHOTOS && <PhotoUpload />}
    </Panel>
  );
}

function Certificates() {
  const { errors } = useMessages("common");
  const when = useWhen();
  const query = useApi<AccreditationView[]>("/hospital/accreditations");
  return (
    <Panel
      title="Certificates"
      text="The website shows a certificate only after an administrator has checked it with the issuer."
      action={
        <FormDialog
          trigger={<Button variant="outline">Add a certificate</Button>}
          title="Add a certificate"
          text="Enter the details exactly as they stand on the certificate."
          schema={accreditationSchema(errors)}
          values={{ body: "", certificateNumber: "", validFrom: "", validUntil: "" }}
          onSubmit={(v) => api.post<AccreditationView>("/hospital/accreditations", v)}
          submit="Send for review"
          done="The certificate was sent for review"
        >
          {({ control }) => (
            <>
              <TextField control={control} name="body" label="Issuer" placeholder="National Accreditation Board for Hospitals" maxLength={120} />
              <TextField control={control} name="certificateNumber" label="Certificate number" maxLength={120} />
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField control={control} name="validFrom" type="date" label="Valid from" />
                <TextField control={control} name="validUntil" type="date" label="Valid until" />
              </div>
            </>
          )}
        </FormDialog>
      }
    >
      <Loaded query={query}>
        {(rows) => (
          <DataTable
            label="Certificates"
            rows={rows}
            empty="No certificates yet"
            columns={[
              { head: "Issuer", cell: (a) => <span className="font-semibold text-navy-950">{a.body}</span> },
              { head: "Number", cell: (a) => a.certificateNumber },
              { head: "Valid", cell: (a) => `${when.date(a.validFrom)} – ${when.date(a.validUntil)}` },
              { head: "Status", cell: (a) => <Status value={a.status} label={a.status === "SUBMITTED" ? "Waiting for review" : undefined} /> },
              {
                head: "Action",
                end: true,
                cell: (a) => (
                  <RowActions>
                    <ConfirmButton
                      trigger={
                        <Button variant="ghost" size="sm" aria-label={`Remove ${a.body}`}>
                          Remove
                        </Button>
                      }
                      title={`Remove the certificate of ${a.body}?`}
                      confirm="Remove"
                      danger
                      onConfirm={() => api.delete(`/hospital/accreditations/${a.id}`)}
                      done="The certificate was removed"
                    />
                  </RowActions>
                ),
              },
            ]}
          />
        )}
      </Loaded>
    </Panel>
  );
}

export function HospitalProfile() {
  const query = useApi<HospitalProfileView>("/hospital/profile");
  return (
    <Loaded query={query} skeleton={<PageSkeleton />}>
      {(h) => (
        <>
          <PageHead title="Hospital profile" text={`${h.name}, ${h.city}`}>
            {(h.status === "DRAFT" || h.status === "REJECTED") && (
              <ActionButton run={() => api.post("/hospital/profile/submit")} done="The profile was sent for review">
                Send for review
              </ActionButton>
            )}
          </PageHead>
          <div className="space-y-6">
            <ProfileNotice status={h.status} reason={h.statusReason}>
              {h.status === "VERIFIED" && <p>A change of the name, the address, the texts or the specialties is checked again. The profile is not public in the meantime.</p>}
            </ProfileNotice>
            <Photos images={h.images} />
            <Certificates />
            <HospitalForm key={h.updatedAt} hospital={h} save={(v) => api.put("/hospital/profile", v)} />
          </div>
        </>
      )}
    </Loaded>
  );
}
