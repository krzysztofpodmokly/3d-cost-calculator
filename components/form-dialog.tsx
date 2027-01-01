"use client";

import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type FormEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { LoaderCircleIcon } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import {
  useDialogControl,
  type DialogControl,
} from "@/components/dialog-control";
import { submitWithImage } from "@/components/image-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";

/** What a Server Action that saves a form returns. */
type FormState = {
  fieldErrors?: { image?: string[]; [field: string]: string[] | undefined };
  /** A failure that concerns no single field. */
  formError?: string;
  /** Saved without opening another page, so the dialog closes. */
  saved?: boolean;
};

type SaveAction = (formData: FormData) => Promise<FormState>;

/** Runs a save in the surrounding dialog, which closes after it succeeds. */
const SaveContext = createContext(
  (action: SaveAction, formData: FormData): Promise<FormState> =>
    action(formData)
);

/**
 * A dialog that closes once its `DialogForm` is saved. It opens from its own
 * trigger button, or from elsewhere when given a `control` instead.
 */
export function FormDialog({
  title,
  trigger,
  children,
  control,
  focusAfterRemoval,
  content,
}: {
  title: string;
  /** Id of the element to focus when saving removes the trigger from the page. */
  focusAfterRemoval?: string;
  /** Content of the dialog. */
  content: ReactNode;
} & (
  | {
      trigger: ReactElement;
      /** Content of the trigger button. */
      children: ReactNode;
      control?: undefined;
    }
  | { trigger?: undefined; children?: undefined; control: DialogControl }
)) {
  const ownControl = useDialogControl();
  const { open, setOpen, finalFocus } = control ?? ownControl;
  const saving = useRef(false);
  const saved = useRef(false);

  // Next.js keeps the page's state after opening another address, so close the
  // dialog when the page is hidden; otherwise it would be open on return.
  useLayoutEffect(
    () => () => {
      setOpen(false);
      if (saved.current && focusAfterRemoval) {
        document.getElementById(focusAfterRemoval)?.focus();
      }
    },
    [focusAfterRemoval, setOpen]
  );

  async function save(action: SaveAction, formData: FormData) {
    saving.current = true;
    try {
      const result = await action(formData);
      if (result.saved) {
        saved.current = true;
        setOpen(false);
      }
      return result;
    } finally {
      saving.current = false;
    }
  }

  // Closing during a save would lose its error and allow a second submit.
  function handleOpenChange(nextOpen: boolean) {
    if (!saving.current) setOpen(nextOpen);
  }

  return (
    // A stray click outside must not discard the entered values.
    <Dialog open={open} onOpenChange={handleOpenChange} disablePointerDismissal>
      {trigger && <DialogTrigger render={trigger}>{children}</DialogTrigger>}
      <DialogContent
        finalFocus={finalFocus}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <SaveContext value={save}>{content}</SaveContext>
      </DialogContent>
    </Dialog>
  );
}

/** A form with its save button; render it inside a `FormDialog`. */
export function DialogForm<State extends FormState>({
  action,
  failedMessage,
  children,
}: {
  action: (formData: FormData) => Promise<State>;
  /** Shown when the action could not be reached. */
  failedMessage: string;
  /** Renders the fields with the errors of the last save. */
  children: (fieldErrors: NonNullable<State["fieldErrors"]>) => ReactNode;
}) {
  const save = useContext(SaveContext);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, submit, pending] = useActionState(
    async (_previous: FormState, formData: FormData): Promise<FormState> => {
      try {
        return await submitWithImage((data) => save(action, data), formData);
      } catch (error) {
        // Lets the action's redirect through.
        unstable_rethrow(error);
        return { formError: failedMessage };
      }
    },
    {}
  );

  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Unlike the `action` prop, this keeps the entered values after a failure.
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => submit(formData));
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      // The server's messages are in Polish; the browser's may not be.
      noValidate
      className="flex min-w-0 flex-col gap-4"
    >
      <FieldGroup>
        {children(
          (state.fieldErrors ?? {}) as NonNullable<State["fieldErrors"]>
        )}
      </FieldGroup>
      {/* Removed while saving, so a repeated failure is announced again. */}
      {!pending && <FieldError>{state.formError}</FieldError>}
      <DialogFooter>
        <Button
          type="submit"
          disabled={pending}
          // Keeps keyboard focus in place while saving.
          focusableWhenDisabled
          className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
        >
          {pending && (
            <LoaderCircleIcon
              aria-hidden
              className="animate-spin motion-reduce:animate-none"
            />
          )}
          {pending ? "Zapisywanie…" : "Zapisz"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Connects a single input with its label and errors. */
export function FormField({
  label,
  errors,
  children,
}: {
  label: string;
  errors?: string[];
  /** Renders the input with the given props. */
  children: (inputProps: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const invalid = Boolean(errors);
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children({
        id,
        "aria-invalid": invalid,
        "aria-describedby": invalid ? `${id}-error` : undefined,
      })}
      <FieldError id={`${id}-error`}>{errors}</FieldError>
    </Field>
  );
}
