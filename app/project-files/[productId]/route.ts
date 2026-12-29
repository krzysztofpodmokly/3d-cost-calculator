import { Readable } from "node:stream";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products, type NewProduct } from "@/db/schema";
import { productNotFoundMessage } from "@/lib/product-form";
import {
  fileTooLarge,
  findContentProblem,
  headSize,
  maxProjectFileSize,
  projectFileFormatOf,
  projectFileUploadFailedMessage,
  unsupportedFormat,
  type ProjectFileFormat,
  type ProjectFileProblem,
} from "@/lib/project-file-formats";
import { deleteUnusedFiles, openFile, withStoredFile } from "@/lib/storage";

type Context = RouteContext<"/project-files/[productId]">;

class ProjectFileError extends Error {
  constructor(readonly problem: ProjectFileProblem) {
    super(problem.message);
  }
}

/**
 * Uploads or replaces a Product's Project File. The body is the raw file and
 * the `name` query parameter its original name. Any failure keeps the old file.
 */
export async function PUT(request: Request, { params }: Context) {
  const { productId } = await params;
  const name = new URL(request.url).searchParams.get("name") ?? "";
  const format = projectFileFormatOf(name);
  if (!format) return problemResponse(unsupportedFormat);

  let previousKey: string | null;
  try {
    previousKey = await withStoredFile(
      checkedContent(request.body, format),
      format.extension,
      ({ key, size }) => {
        // Cancelled after the last byte arrived.
        request.signal.throwIfAborted();
        return replaceProjectFile(productId, {
          projectFileKey: key,
          projectFileName: name,
          projectFileFormat: format.extension,
          projectFileSize: size,
        });
      }
    );
  } catch (error) {
    if (error instanceof ProjectFileError) {
      return problemResponse(error.problem);
    }
    // After a cancelled upload nobody reads the response.
    if (!request.signal.aborted) {
      console.error("Uploading a Project File failed", error);
    }
    return problemResponse({
      message: projectFileUploadFailedMessage,
      status: 500,
    });
  }
  if (previousKey) await deleteUnusedFiles([previousKey]);

  revalidatePath("/products/[slug]", "page");
  return new Response(null, { status: 204 });
}

/** Downloads a Product's Project File under its original name. */
export async function GET(_request: Request, { params }: Context) {
  const { productId } = await params;
  const product = getDb()
    .select({ key: products.projectFileKey, name: products.projectFileName })
    .from(products)
    .where(eq(products.id, Number(productId)))
    .get();
  if (!product?.key || !product.name) return notFound();

  const file = await openFile(product.key);
  if (!file) return notFound();

  return new Response(Readable.toWeb(file.stream) as ReadableStream, {
    headers: {
      "Content-Type":
        projectFileFormatOf(product.name)?.mimeType ??
        "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": attachment(product.name),
      "X-Content-Type-Options": "nosniff",
      // The address stays the same when the file is replaced.
      "Cache-Control": "no-store",
    },
  });
}

/** Passes the uploaded bytes on, and throws when they are not a valid file. */
async function* checkedContent(
  body: ReadableStream<Uint8Array> | null,
  format: ProjectFileFormat
): AsyncGenerator<Uint8Array> {
  // The same stream; only its TypeScript declaration differs.
  const chunks: AsyncIterable<Uint8Array> | [] = body
    ? Readable.fromWeb(body as NodeReadableStream)
    : [];
  let head = new Uint8Array();
  let size = 0;
  for await (const chunk of chunks) {
    size += chunk.byteLength;
    if (size > maxProjectFileSize) throw new ProjectFileError(fileTooLarge);
    if (head.byteLength < headSize) {
      head = Buffer.concat([head, chunk.subarray(0, headSize)]);
    }
    yield chunk;
  }
  const problem = findContentProblem(format, head, size);
  if (problem) throw new ProjectFileError(problem);
}

/** Sets a Product's Project File and returns the key of the previous one. */
function replaceProjectFile(
  productId: string,
  file: Pick<
    NewProduct,
    | "projectFileKey"
    | "projectFileName"
    | "projectFileFormat"
    | "projectFileSize"
  >
): string | null {
  const ownRow = eq(products.id, Number(productId));
  return getDb().transaction((tx) => {
    const previous = tx
      .select({ key: products.projectFileKey })
      .from(products)
      .where(ownRow)
      .get();
    if (!previous) {
      throw new ProjectFileError({
        message: productNotFoundMessage,
        status: 404,
      });
    }
    tx.update(products).set(file).where(ownRow).run();
    return previous.key;
  });
}

/** A Content-Disposition header for a name that may have any characters. */
function attachment(name: string): string {
  const fallback = name.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

function problemResponse({ message, status }: ProjectFileProblem) {
  return Response.json({ error: message }, { status });
}

function notFound() {
  return new Response(null, { status: 404 });
}
