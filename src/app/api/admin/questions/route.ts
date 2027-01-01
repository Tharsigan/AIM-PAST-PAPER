import { NextResponse } from "next/server";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import { questionInputSchema } from "@/lib/admin/validation";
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
  const parsed = questionInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const supabase = await createSupabaseAuthServerClient();
  const { data: questionId, error } = await supabase.rpc(
    "admin_save_question",
    {
      p_question_id: null,
      p_question: parsed.data,
    },
  );
  if (error)
    return respondToDatabaseError(error, "Could not create the question.");
  const { error: difficultyError } = await supabase
    .from("questions")
    .update({ difficulty: parsed.data.difficulty })
    .eq("id", questionId)
    .eq("workflow_status", "draft");
  if (difficultyError)
    return respondToDatabaseError(
      difficultyError,
      "The question was created, but its difficulty could not be saved.",
    );
  return NextResponse.json({ questionId }, { status: 201 });
}
