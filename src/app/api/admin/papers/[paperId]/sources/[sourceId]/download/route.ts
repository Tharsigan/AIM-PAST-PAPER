import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi } from "@/lib/admin/api-auth";
import { createSourceDownloadUrl } from "@/lib/admin/data";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

const uuidSchema = z.uuid();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paperId: string; sourceId: string }> },
) {
  const authorization = await authorizeAdminApi("source:read");
  if ("response" in authorization) return authorization.response;
  const { paperId, sourceId } = await params;
  if (
    !uuidSchema.safeParse(paperId).success ||
    !uuidSchema.safeParse(sourceId).success
  ) {
    return NextResponse.json(
      { error: "Source document was not found." },
      { status: 404 },
    );
  }
  const supabase = await createSupabaseAuthServerClient();
  const { data: source, error } = await supabase
    .from("paper_sources")
    .select("storage_path")
    .eq("id", sourceId)
    .eq("paper_id", paperId)
    .maybeSingle();
  if (error) {
    console.error("Could not load a private source document.", error);
    return NextResponse.json(
      { error: "Could not load the source document." },
      { status: 500 },
    );
  }
  if (!source) {
    return NextResponse.json(
      { error: "Source document was not found." },
      { status: 404 },
    );
  }
  try {
    const response = NextResponse.redirect(
      await createSourceDownloadUrl(source.storage_path),
    );
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (error) {
    console.error("Could not create a private source-document link.", error);
    return NextResponse.json(
      { error: "Could not create a temporary source-document link." },
      { status: 500 },
    );
  }
}
