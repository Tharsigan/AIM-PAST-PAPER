import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import {
  readJsonBody,
  respondToDatabaseError,
  validationError,
} from "@/lib/admin/api";
import {
  canTransitionQuestion,
  hasAdminPermission,
  getWorkflowPermission,
} from "@/lib/admin/authorization";
import { questionWorkflowInputSchema } from "@/lib/admin/validation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

const uuidSchema = z.uuid();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ questionId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const { questionId } = await params;
  if (!uuidSchema.safeParse(questionId).success) {
    return NextResponse.json(
      { error: "Question ID is invalid." },
      { status: 400 },
    );
  }
  const parsedBody = await readJsonBody(request);
  if ("response" in parsedBody) return parsedBody.response;
  const parsed = questionWorkflowInputSchema.safeParse(parsedBody.body);
  if (!parsed.success) return validationError(parsed.error.issues);

  const authorization = await authorizeAdminApi("content:read");
  if ("response" in authorization) return authorization.response;

  const supabase = await createSupabaseAuthServerClient();
  const { data: current, error: loadError } = await supabase
    .from("questions")
    .select("workflow_status")
    .eq("id", questionId)
    .maybeSingle();
  if (loadError) {
    return respondToDatabaseError(
      loadError,
      "Could not load question workflow.",
    );
  }
  if (!current) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  const permission = getWorkflowPermission(
    parsed.data.workflowStatus,
    current.workflow_status,
  );
  if (!hasAdminPermission(authorization.admin.role, permission)) {
    return NextResponse.json(
      { error: "You do not have permission to perform this action." },
      { status: 403 },
    );
  }
  if (
    !canTransitionQuestion(
      authorization.admin.role,
      current.workflow_status,
      parsed.data.workflowStatus,
    )
  ) {
    return NextResponse.json(
      { error: "This role cannot perform the requested workflow transition." },
      { status: 403 },
    );
  }

  const { error } = await supabase.rpc("transition_question_status", {
    p_question_id: questionId,
    p_workflow_status: parsed.data.workflowStatus,
  });
  if (error) {
    return respondToDatabaseError(
      error,
      "Could not update the question workflow.",
    );
  }
  return NextResponse.json({ workflowStatus: parsed.data.workflowStatus });
}
