import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import { questionInputSchema } from "@/lib/admin/validation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

const uuidSchema = z.uuid();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ questionId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const authorization = await authorizeAdminApi("content:write");
  if ("response" in authorization) return authorization.response;
  const { questionId } = await params;
  if (!uuidSchema.safeParse(questionId).success) {
    return NextResponse.json(
      { error: "Question ID is invalid." },
      { status: 400 },
    );
  }
  const parsedBody = await readJsonBody(request);
  if ("response" in parsedBody) return parsedBody.response;
  const parsed = questionInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const supabase = await createSupabaseAuthServerClient();
  const { data, error } = await supabase.rpc("admin_save_question", {
    p_question_id: questionId,
    p_question: parsed.data,
  });
  if (error)
    return respondToDatabaseError(error, "Could not update the question.");
  const { error: difficultyError } = await supabase
    .from("questions")
    .update({ difficulty: parsed.data.difficulty })
    .eq("id", questionId)
    .eq("workflow_status", "draft");
  if (difficultyError)
    return respondToDatabaseError(
      difficultyError,
      "The question was updated, but its difficulty could not be saved.",
    );
  return NextResponse.json({ questionId: data });
}
