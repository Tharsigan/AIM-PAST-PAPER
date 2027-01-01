import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import { paperInputSchema } from "@/lib/admin/validation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

const uuidSchema = z.uuid();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ paperId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const authorization = await authorizeAdminApi("content:write");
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
  const parsed = paperInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const supabase = await createSupabaseAuthServerClient();
  const { data, error } = await supabase.rpc("admin_save_paper", {
    p_paper_id: paperId,
    p_paper: parsed.data,
  });
  if (error)
    return respondToDatabaseError(error, "Could not update the paper.");
  return NextResponse.json({ paperId: data });
}
