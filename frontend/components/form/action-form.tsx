"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type ReactElement, type ReactNode } from "react";
import { useForm, type DefaultValues, type FieldValues, type Resolver, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormError, TextareaField, useServerErrors } from "@/components/form/fields";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useAction, useRefresh } from "@/hooks/use-api";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { optionalText, text as requiredText } from "@/validations/common";

type Form<I extends FieldValues, O> = UseFormReturn<I, unknown, O>;

interface FormOptions<I extends FieldValues, O, R> {
  schema: z.ZodType<O, I>;
  values: I;
  onSubmit: (values: O) => Promise<R>;
  /** Shown for a moment after it worked. */
  done?: string;
  onDone?: (result: R) => void;
}

/** One way for every form: check, send, put errors next to their fields, load the page again. */
export function useActionForm<I extends FieldValues, O, R>({ schema, values, onSubmit, done, onDone }: FormOptions<I, O, R>) {
  const form = useForm<I, unknown, O>({ resolver: zodResolver(schema) as unknown as Resolver<I, unknown, O>, defaultValues: values as DefaultValues<I> });
  const explain = useServerErrors(form as unknown as UseFormReturn<I>);
  const refresh = useRefresh();
  const [error, setError] = useState<string | null>(null);
  const submit = form.handleSubmit(async (output) => {
    setError(null);
    try {
      const result = await onSubmit(output);
      await refresh();
      if (done) toast.success(done);
      onDone?.(result);
    } catch (e) {
      setError(explain(e));
    }
  });
  return { form, submit, error, pending: form.formState.isSubmitting };
}

interface ActionFormProps<I extends FieldValues, O, R> extends FormOptions<I, O, R> {
  submit: string;
  danger?: boolean;
  children: (form: Form<I, O>) => ReactNode;
  /** More buttons next to the main one. */
  extra?: ReactNode;
  className?: string;
}

export function ActionForm<I extends FieldValues, O, R>({ submit: label, danger, children, extra, className, ...options }: ActionFormProps<I, O, R>) {
  const { form, submit, error, pending } = useActionForm(options);
  return (
    <form
      method="post"
      onSubmit={(e) => {
        // A dialog can be opened from inside another form
        e.stopPropagation();
        void submit(e);
      }}
      noValidate
      className={cn("space-y-5", className)}
    >
      {children(form)}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant={danger ? "destructive" : "default"} disabled={pending}>
          {pending && <Spinner />}
          {label}
        </Button>
        {extra}
      </div>
    </form>
  );
}

interface FormDialogProps<I extends FieldValues, O, R> extends Omit<ActionFormProps<I, O, R>, "extra" | "className"> {
  trigger: ReactElement;
  title: string;
  text?: ReactNode;
  wide?: boolean;
}

/** A button that opens a form. The form starts fresh each time and closes when it was sent. */
export function FormDialog<I extends FieldValues, O, R>({ trigger, title, text, wide, onDone, ...form }: FormDialogProps<I, O, R>) {
  const common = useMessages("common");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={cn("max-h-[92dvh] overflow-y-auto", wide ? "sm:max-w-2xl" : "sm:max-w-lg")} {...(text ? {} : { "aria-describedby": undefined })}>
        <DialogHeader className="pe-8">
          <DialogTitle className="text-xl leading-snug">{title}</DialogTitle>
          {text && <DialogDescription className="leading-6">{text}</DialogDescription>}
        </DialogHeader>
        <ActionForm
          {...form}
          onDone={(result) => {
            setOpen(false);
            onDone?.(result);
          }}
          extra={
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {/* "Cancel the booking" beside "Cancel" would be a riddle */}
              {form.danger ? common.back : common.cancel}
            </Button>
          }
        />
      </DialogContent>
    </Dialog>
  );
}

interface ReasonProps<R> {
  trigger: ReactElement;
  title: string;
  text?: ReactNode;
  label: string;
  submit: string;
  onSubmit: (reason: string) => Promise<R>;
  done?: string;
  onDone?: (result: R) => void;
  danger?: boolean;
  optional?: boolean;
  max?: number;
  /** Suggested words that can be changed. */
  initial?: string;
}

/** Asks for a few words before something is refused, cancelled or changed. */
export function ReasonDialog<R>({ label, optional, max = 500, initial = "", onSubmit, ...dialog }: ReasonProps<R>) {
  const common = useMessages("common");
  return (
    <FormDialog {...dialog} schema={z.object({ reason: optional ? optionalText(common.errors, max) : requiredText(common.errors, max) })} values={{ reason: initial }} onSubmit={(v) => onSubmit(v.reason)}>
      {({ control }) => <TextareaField control={control} name="reason" label={label} optional={optional ? common.optional : undefined} dir="auto" rows={4} maxLength={max} />}
    </FormDialog>
  );
}

interface ConfirmProps<R> {
  trigger: ReactElement;
  title: string;
  text?: ReactNode;
  confirm: string;
  onConfirm: () => Promise<R>;
  done?: string;
  onDone?: (result: R) => void;
  danger?: boolean;
}

/** Asks once more before something that is hard to take back. */
export function ConfirmButton<R>({ trigger, title, text, confirm, onConfirm, done, onDone, danger }: ConfirmProps<R>) {
  const common = useMessages("common");
  const [open, setOpen] = useState(false);
  const action = useAction(onConfirm, {
    done,
    onDone: (result) => {
      setOpen(false);
      onDone?.(result);
    },
  });
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent {...(text ? {} : { "aria-describedby": undefined })}>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl leading-snug">{title}</AlertDialogTitle>
          {text && <AlertDialogDescription className="leading-6">{text}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{danger ? common.back : common.cancel}</AlertDialogCancel>
          <Button variant={danger ? "destructive" : "default"} disabled={action.isPending} onClick={() => action.mutate()}>
            {action.isPending && <Spinner />}
            {confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A button that acts at once. */
export function ActionButton<R>({ run, done, onDone, children, ...button }: { run: () => Promise<R>; done?: string; onDone?: (result: R) => void } & Omit<React.ComponentProps<typeof Button>, "onClick">) {
  const action = useAction(run, { done, onDone });
  return (
    <Button {...button} disabled={button.disabled || action.isPending} onClick={() => action.mutate()}>
      {action.isPending && <Spinner />}
      {children}
    </Button>
  );
}
