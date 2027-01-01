import { NextResponse } from "next/server";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import { paperInputSchema } from "@/lib/admin/validation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const authorization = await authorizeAdminApi("content:write");
  if ("response" in authorization) return authorization.response;

  const parsedBody = await readJsonBody(request);
  if ("response" in parsedBody) return parsedBody.response;
  const parsed = paperInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const supabase = await createSupabaseAuthServerClient();
  const { data: paperId, error } = await supabase.rpc("admin_save_paper", {
    p_paper_id: null,
    p_paper: parsed.data,
  });
  if (error)
    return respondToDatabaseError(error, "Could not create the paper.");
  return NextResponse.json({ paperId }, { status: 201 });
}
