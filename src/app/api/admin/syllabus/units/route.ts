import { NextResponse } from "next/server";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import { syllabusUnitInputSchema } from "@/lib/admin/validation";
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
  const parsed = syllabusUnitInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const supabase = await createSupabaseAuthServerClient();
  const { data: unitId, error } = await supabase.rpc(
    "admin_save_syllabus_unit",
    {
      p_unit_id: null,
      p_unit: parsed.data,
    },
  );
  if (error)
    return respondToDatabaseError(error, "Could not create syllabus unit.");
  return NextResponse.json({ unitId }, { status: 201 });
}
