import { Readable } from "node:stream";
import { imageFormatOfKey } from "@/lib/image-formats";
import { isStorageKey, openFile } from "@/lib/storage";

/** Serves stored images only; Project Files are not exposed here. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/images/[key]">
) {
  const { key } = await params;
  const format = imageFormatOfKey(key);
  if (!format || !isStorageKey(key)) return notFound();

  const file = await openFile(key);
  if (!file) return notFound();

  return new Response(Readable.toWeb(file.stream) as ReadableStream, {
    headers: {
      "Content-Type": format.mimeType,
      "Content-Length": String(file.size),
      "X-Content-Type-Options": "nosniff",
      // Keys are random and never reused, so the content never changes.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

function notFound() {
  return new Response(null, { status: 404 });
}
