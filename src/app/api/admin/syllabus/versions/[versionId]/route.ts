import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import { syllabusVersionInputSchema } from "@/lib/admin/validation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

const uuidSchema = z.uuid();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const authorization = await authorizeAdminApi("content:write");
  if ("response" in authorization) return authorization.response;
  const { versionId } = await params;
  if (!uuidSchema.safeParse(versionId).success) {
    return NextResponse.json(
      { error: "Syllabus version ID is invalid." },
      { status: 400 },
    );
  }
  const parsedBody = await readJsonBody(request);
  if ("response" in parsedBody) return parsedBody.response;
  const parsed = syllabusVersionInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const supabase = await createSupabaseAuthServerClient();
  const { data, error } = await supabase.rpc("admin_save_syllabus_version", {
    p_version_id: versionId,
    p_version: parsed.data,
  });
  if (error)
    return respondToDatabaseError(error, "Could not update syllabus version.");
  return NextResponse.json({ versionId: data });
}
