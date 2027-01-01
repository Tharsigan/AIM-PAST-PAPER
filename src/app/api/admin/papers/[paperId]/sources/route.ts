import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import { paperSourceInputSchema } from "@/lib/admin/validation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import {
  hasPdfSignature,
  MAX_SOURCE_PDF_BYTES,
} from "@/lib/admin/source-file-validation";

const uuidSchema = z.uuid();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const authorization = await authorizeAdminApi("source:write");
  if ("response" in authorization) return authorization.response;
  const { paperId } = await params;
  if (!uuidSchema.safeParse(paperId).success) {
    return NextResponse.json(
      { error: "Paper ID is invalid." },
      { status: 400 },
    );
  }
  const parsedBody = await readJsonBody(request);
  if ("response" in parsedBody) return parsedBody.response;
  const parsed = paperSourceInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);
  const pathPattern = new RegExp(
    `^${paperId}/[0-9a-f-]{36}-[A-Za-z0-9._-]+$`,
    "i",
  );
  if (!pathPattern.test(parsed.data.storagePath)) {
    return NextResponse.json(
      { error: "Source document path is invalid." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const sourceStorage = supabase.storage.from("question-sources");
  const { data: sourceInfo, error: infoError } = await sourceStorage.info(
    parsed.data.storagePath,
  );
  if (infoError || !sourceInfo) {
    console.error(
      "Could not inspect an uploaded private source document.",
      infoError,
    );
    return NextResponse.json(
      { error: "Uploaded source PDF could not be verified." },
      { status: 400 },
    );
  }
  const sourceSize = sourceInfo.size;
  if (
    typeof sourceSize !== "number" ||
    !Number.isSafeInteger(sourceSize) ||
    sourceSize < 1 ||
    sourceSize > MAX_SOURCE_PDF_BYTES
  ) {
    return NextResponse.json(
      { error: "Source document must be a valid PDF under 50 MB." },
      { status: 415 },
    );
  }
  try {
    const { data: signedSource, error: signedUrlError } =
      await sourceStorage.createSignedUrl(parsed.data.storagePath, 60);
    if (signedUrlError || !signedSource) {
      console.error(
        "Could not create a temporary link to verify a source PDF.",
        signedUrlError,
      );
      return NextResponse.json(
        { error: "Uploaded source PDF could not be verified." },
        { status: 400 },
      );
    }
    const response = await fetch(signedSource.signedUrl, {
      cache: "no-store",
      headers: { Range: "bytes=0-1023" },
    });
    const contentRange = response.headers.get("content-range");
    const range = contentRange?.match(/^bytes 0-(\d+)\/(\d+)$/);
    const returnedBytes = range ? Number(range[1]) + 1 : 0;
    const expectedBytes = Math.min(sourceSize, 1024);
    if (
      response.status !== 206 ||
      Number(range?.[2]) !== sourceSize ||
      returnedBytes !== expectedBytes ||
      (response.headers.has("content-length") &&
        Number(response.headers.get("content-length")) !== returnedBytes)
    ) {
      await response.body?.cancel();
      return NextResponse.json(
        { error: "Uploaded source PDF could not be verified." },
        { status: 415 },
      );
    }
    const header = new Uint8Array(await response.arrayBuffer());
    if (header.length !== expectedBytes || !hasPdfSignature(header)) {
      return NextResponse.json(
        { error: "Source document must be a valid PDF under 50 MB." },
        { status: 415 },
      );
    }
  } catch (error) {
    console.error("Could not inspect the uploaded PDF header.", error);
    return NextResponse.json(
      { error: "Uploaded source PDF could not be verified." },
      { status: 502 },
    );
  }

  const { data: source, error } = await supabase
    .from("paper_sources")
    .insert({
      paper_id: paperId,
      source_name: parsed.data.sourceName,
      file_name: parsed.data.fileName,
      storage_path: parsed.data.storagePath,
      authorization_note: parsed.data.authorizationNote,
      uploaded_by: authorization.admin.userId,
    })
    .select("id")
    .single();
  if (error) {
    return respondToDatabaseError(
      error,
      "Could not save source-document details.",
    );
  }
  return NextResponse.json({ sourceId: source.id }, { status: 201 });
}
