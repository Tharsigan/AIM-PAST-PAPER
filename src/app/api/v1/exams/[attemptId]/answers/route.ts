import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { studentExamAnswerSchema } from "@/lib/student/validation";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

type RouteParams = Promise<{ attemptId: string }>;

export async function PUT(
  request: Request,
  { params }: { params: RouteParams },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const { attemptId } = await params;
  if (!z.uuid().safeParse(attemptId).success) {
    return NextResponse.json(
      { error: "Invalid examination ID." },
      { status: 400 },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }
  const parsed = studentExamAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Examination answer is invalid." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to save examination answers." },
      { status: 401 },
    );
  }
  const { data, error } = await supabase.rpc("save_student_exam_answer", {
    p_attempt_id: attemptId,
    p_question_id: parsed.data.questionId,
    p_option_number: parsed.data.optionNumber,
    p_written_response: parsed.data.writtenResponse,
  });
  if (error) {
    if (error.code === "P0002") {
      return NextResponse.json(
        { error: "Examination not found." },
        { status: 404 },
      );
    }
    if (error.code === "55000") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error.code === "22023") {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Could not save student examination answer.", error);
    return NextResponse.json(
      { error: "Answer could not be saved." },
      { status: 500 },
    );
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
