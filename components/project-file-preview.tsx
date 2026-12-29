"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { formatLength } from "@/lib/format";
import type { ModelLoader } from "@/lib/model-loader";
import type { ModelViewer, PartSize } from "@/lib/model-viewer";
import { projectFilePreviewFailedMessage } from "@/lib/project-file-formats";

/**
 * Downloads a Project File and shows it in 3D. Give it the file's key as its
 * `key`, so that a replaced file is loaded anew.
 */
export function ProjectFilePreview({
  id,
  url,
  fileName,
  importLoader,
}: {
  id: string;
  url: string;
  fileName: string;
  importLoader: () => Promise<ModelLoader>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ModelViewer>(null);
  // Undefined while loading.
  const [parts, setParts] = useState<PartSize[]>();
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<number>();

  useEffect(() => {
    const loading = new AbortController();
    const { signal } = loading;

    function closeViewer() {
      viewerRef.current?.dispose();
      viewerRef.current = null;
    }

    function fail(error?: unknown) {
      if (signal.aborted) return;
      console.error("Showing the Project File preview failed", error);
      loading.abort();
      closeViewer();
      setFailed(true);
    }

    async function load() {
      const [{ ModelViewer }, loadModel] = await Promise.all([
        import("@/lib/model-viewer"),
        importLoader(),
      ]);
      if (signal.aborted || !containerRef.current) return;
      // Before the download, which is useless without WebGL.
      const viewer = new ModelViewer(containerRef.current, {
        label: `Podgląd 3D pliku ${fileName}`,
        onSelect: setSelected,
        onFailure: () => fail(new Error("WebGL context lost")),
      });
      viewerRef.current = viewer;

      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`HTTP status ${response.status}`);
      const content = await response.arrayBuffer();
      if (signal.aborted) return;
      setParts(viewer.show(loadModel(content)));
    }

    load().catch(fail);
    return () => {
      loading.abort();
      closeViewer();
      // Next.js may only hide the page, and show it again later.
      setParts(undefined);
      setFailed(false);
      setSelected(undefined);
    };
  }, [url, fileName, importLoader]);

  useEffect(() => {
    if (parts) viewerRef.current?.select(selected);
  }, [parts, selected]);

  if (failed) {
    return (
      <div id={id}>
        <FieldError>{projectFilePreviewFailedMessage}</FieldError>
      </div>
    );
  }

  const count = parts?.length ?? 0;
  const size = selected === undefined ? undefined : parts?.[selected];
  const partName =
    selected === undefined ? undefined : `Część ${selected + 1} z ${count}`;

  /** Selects the next or previous part, going round at either end. */
  function step(offset: 1 | -1) {
    const from = selected ?? (offset === 1 ? -1 : count);
    setSelected((from + offset + count) % count);
  }

  return (
    <div id={id} className="flex flex-col gap-3 text-sm">
      <div className="relative h-72 overflow-hidden rounded-lg border bg-muted sm:h-96">
        <div ref={containerRef} className="absolute inset-0" />
        {parts ? (
          <div className="absolute top-2 right-2 flex flex-col gap-1">
            <Button
              variant="secondary"
              size="icon"
              aria-label="Przybliż"
              onClick={() => viewerRef.current?.zoomIn()}
            >
              <ZoomInIcon />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Oddal"
              onClick={() => viewerRef.current?.zoomOut()}
            >
              <ZoomOutIcon />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Przywróć widok początkowy"
              onClick={() => viewerRef.current?.resetView()}
            >
              <RotateCcwIcon />
            </Button>
          </div>
        ) : (
          <div
            aria-hidden
            className="absolute inset-0 flex items-center justify-center gap-2 text-muted-foreground"
          >
            <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" />
            Wczytywanie podglądu…
          </div>
        )}
      </div>
      <p role="status" className="sr-only">
        {!parts && "Wczytywanie podglądu…"}
        {parts && !size && "Podgląd wczytany."}
        {size &&
          `${partName}. Szerokość ${formatLength(size.width)}, głębokość ${formatLength(size.depth)}, wysokość ${formatLength(size.height)}.`}
      </p>
      {parts && (
        <>
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Poprzednia część"
              onClick={() => step(-1)}
            >
              <ChevronLeftIcon />
            </Button>
            <p className="text-center font-medium tabular-nums">
              {partName ?? "Wybierz część"}
            </p>
            <Button
              variant="outline"
              size="icon"
              aria-label="Następna część"
              onClick={() => step(1)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <Dimension label="Szerokość" value={size?.width} />
            <Dimension label="Głębokość" value={size?.depth} />
            <Dimension label="Wysokość" value={size?.height} />
          </dl>
          <p className="text-xs text-muted-foreground">
            <span className="pointer-coarse:hidden">
              Przeciągnij, aby obrócić. Ctrl i kółko myszy przybliża, prawy
              przycisk przesuwa.
            </span>
            <span className="hidden pointer-coarse:inline">
              Przesuń palcem w bok, aby obrócić. Dwoma palcami przybliżysz i
              przesuniesz.
            </span>
          </p>
        </>
      )}
    </div>
  );
}

function Dimension({ label, value }: { label: string; value?: number }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">
        {value === undefined ? "–" : formatLength(value)}
      </dd>
    </div>
  );
}
