"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import {
  BoxIcon,
  DownloadIcon,
  LoaderCircleIcon,
  UploadIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { deleteProjectFile } from "@/app/products/[slug]/actions";
import { DeleteDialog } from "@/components/delete-dialog";
import { ProjectFilePreview } from "@/components/project-file-preview";
import { Button, buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { formatFileSize } from "@/lib/format";
import type { ProductDetails } from "@/lib/products";
import {
  findContentProblem,
  headSize,
  projectFileDeleteFailedMessage,
  projectFileFormatOf,
  projectFileFormats,
  projectFileHint,
  projectFileUploadFailedMessage,
  unsupportedFormat,
} from "@/lib/project-file-formats";

const acceptedFiles = projectFileFormats
  .flatMap(({ extension, mimeType }) => [`.${extension}`, mimeType])
  .join(",");

/** Shows a Product's Project File with its upload, download, preview, and deletion. */
export function ProjectFileSection({
  productId,
  file,
}: {
  productId: number;
  file: ProductDetails["projectFile"];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  // Set from choosing a file until its upload ends, so a second cannot start.
  const uploadRef = useRef<AbortController>(null);
  // How much was sent, from 0 to 1; undefined when nothing is being uploaded.
  const [progress, setProgress] = useState<number>();
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  // Unique, as Next.js may keep other Product pages hidden in the document.
  const id = `project-file-${productId}`;
  const url = `/project-files/${productId}`;
  const importLoader = file && projectFileFormatOf(file.name)?.importLoader;
  const busy = progress !== undefined || refreshing;
  // Once everything is sent, the server may already have saved the file.
  const cancellable = progress !== undefined && progress < 1;
  const percent = Math.floor((progress ?? 1) * 100);

  function chooseFile() {
    if (!busy) inputRef.current?.click();
  }

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const chosen = input.files?.[0];
    if (!chosen || uploadRef.current) return;

    const upload = new AbortController();
    uploadRef.current = upload;
    setError(undefined);
    setAnnouncement("");
    let everythingSent = false;
    try {
      const problem = await findProblem(chosen);
      if (problem) {
        setError(problem);
        return;
      }
      setProgress(0);
      const failure = await sendFile(productId, chosen, {
        signal: upload.signal,
        onProgress: (sent) => {
          everythingSent = sent === 1;
          if (everythingSent) keepFocus();
          setProgress(sent);
        },
      });
      if (failure) {
        setError(failure);
      } else {
        setAnnouncement("Plik został zapisany.");
        // Otherwise the preview would open by itself for a later file.
        if (!projectFileFormatOf(chosen.name)?.importLoader) {
          setPreviewOpen(false);
        }
        startRefresh(() => router.refresh());
      }
    } catch {
      if (upload.signal.aborted) setAnnouncement("Wysyłanie anulowano.");
      else setError(projectFileUploadFailedMessage);
      // The new file may be saved already, so the preview may show an old one.
      if (everythingSent) setPreviewOpen(false);
    } finally {
      keepFocus();
      setProgress(undefined);
      uploadRef.current = null;
      // Lets the same file be chosen again.
      input.value = "";
    }
  }

  async function handleDelete() {
    const result = await deleteProjectFile(productId);
    if (!result.error) {
      setError(undefined);
      setPreviewOpen(false);
      setAnnouncement("Plik został usunięty.");
    }
    return result;
  }

  /** Moves focus off the cancel button before it disappears. */
  function keepFocus() {
    if (document.activeElement === cancelButtonRef.current) {
      uploadButtonRef.current?.focus();
    }
  }

  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground"
    >
      <h2 id={`${id}-heading`} className="font-medium">
        Plik projektu
      </h2>
      <div className="flex flex-col gap-1 text-sm">
        {file && (
          <p>
            <span className="font-medium wrap-anywhere">{file.name}</span>{" "}
            <span className="whitespace-nowrap text-muted-foreground tabular-nums">
              ({formatFileSize(file.size)})
            </span>
          </p>
        )}
        <p id={`${id}-hint`} className="text-muted-foreground">
          {projectFileHint}
        </p>
      </div>
      {progress !== undefined && (
        <div className="flex items-center gap-3 text-sm">
          <div
            role="progressbar"
            aria-label="Wysyłanie pliku projektu"
            aria-valuenow={percent}
            className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span aria-hidden className="tabular-nums">
            {percent}%
          </span>
        </div>
      )}
      <FieldError>{error}</FieldError>
      <p role="status" className="sr-only">
        {progress === undefined ? announcement : describeProgress(progress)}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={acceptedFiles}
        onChange={handleChange}
        hidden
      />
      <div className="flex flex-wrap gap-2">
        {file && (
          <a
            href={url}
            download={file.name}
            className={buttonVariants({ variant: "outline" })}
          >
            <DownloadIcon data-icon="inline-start" />
            Pobierz
          </a>
        )}
        {importLoader && (
          <Button
            variant="outline"
            aria-expanded={previewOpen}
            aria-controls={`${id}-preview`}
            onClick={() => setPreviewOpen(!previewOpen)}
          >
            <BoxIcon data-icon="inline-start" />
            {previewOpen ? "Zamknij podgląd" : "Podgląd 3D"}
          </Button>
        )}
        <Button
          id={`${id}-upload`}
          ref={uploadButtonRef}
          variant="outline"
          aria-describedby={`${id}-hint`}
          onClick={chooseFile}
          disabled={busy}
          // Keeps keyboard focus in place while uploading.
          focusableWhenDisabled
          className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircleIcon
              data-icon="inline-start"
              className="animate-spin motion-reduce:animate-none"
            />
          ) : (
            <UploadIcon data-icon="inline-start" />
          )}
          {uploadLabel({ busy, sending: cancellable, replacing: !!file })}
        </Button>
        {cancellable && (
          <Button
            ref={cancelButtonRef}
            variant="outline"
            onClick={() => uploadRef.current?.abort()}
          >
            Anuluj
          </Button>
        )}
        {file && !busy && (
          <DeleteDialog
            title={`Usunąć plik „${file.name}”?`}
            description="Wydruki i koszty pozostaną bez zmian. Tej operacji nie można cofnąć."
            confirmLabel="Usuń plik"
            failedMessage={projectFileDeleteFailedMessage}
            action={handleDelete}
            trigger={
              <Button variant="destructive" aria-label="Usuń plik projektu" />
            }
            focusAfterRemoval={`${id}-upload`}
          />
        )}
      </div>
      {/* Once a new file is saved, the old one is not shown while refreshing. */}
      {file && importLoader && previewOpen && !refreshing && (
        <ProjectFilePreview
          key={file.key}
          id={`${id}-preview`}
          url={url}
          fileName={file.name}
          importLoader={importLoader}
        />
      )}
    </section>
  );
}

function uploadLabel({
  busy,
  sending,
  replacing,
}: {
  busy: boolean;
  sending: boolean;
  replacing: boolean;
}): string {
  if (sending) return "Wysyłanie…";
  if (busy) return "Zapisywanie…";
  return replacing ? "Zamień" : "Dodaj plik";
}

/** Describes the progress in steps of 25%, so it is not announced constantly. */
function describeProgress(progress: number): string {
  if (progress === 1) return "Zapisywanie pliku…";
  return `Wysyłanie pliku: ${Math.floor(progress * 4) * 25}%`;
}

/** Checks a file before it is sent, the way the server will. */
async function findProblem(file: File): Promise<string | undefined> {
  const format = projectFileFormatOf(file.name);
  if (!format) return unsupportedFormat.message;
  const head = new Uint8Array(await file.slice(0, headSize).arrayBuffer());
  return findContentProblem(format, head, file.size)?.message;
}

/**
 * Uploads a file and returns the server's error message, if any. Rejects when
 * the upload was cancelled or the connection failed. Uses XMLHttpRequest, as
 * `fetch` does not report upload progress.
 */
function sendFile(
  productId: number,
  file: File,
  {
    signal,
    onProgress,
  }: { signal: AbortSignal; onProgress: (sent: number) => void }
): Promise<string | undefined> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const query = new URLSearchParams({ name: file.name });
    request.open("PUT", `/project-files/${productId}?${query}`);
    request.responseType = "json";
    request.upload.onprogress = ({ loaded, total }) =>
      onProgress(loaded / total);
    request.onload = () => {
      if (request.status === 204) resolve(undefined);
      else resolve(request.response?.error ?? projectFileUploadFailedMessage);
    };
    request.onerror = () => reject(new Error("Connection failed"));
    request.onabort = () => reject(new Error("Cancelled"));
    signal.addEventListener("abort", () => request.abort());
    request.send(file);
  });
}
