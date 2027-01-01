import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

type RouteParams = Promise<{ attemptId: string }>;

export async function GET(
  _request: Request,
  { params }: { params: RouteParams },
) {
  const { attemptId } = await params;
  if (!z.uuid().safeParse(attemptId).success) {
    return NextResponse.json(
      { error: "Invalid examination ID." },
      { status: 400 },
    );
  }
  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to open the examination." },
      { status: 401 },
    );
  }

  const { data: attempt, error } = await supabase
    .from("student_exam_attempts")
    .select(
      "id, user_id, paper_id, locale_code, duration_seconds, started_at, deadline_at, submitted_at, objective_earned_marks, objective_available_marks, manual_question_count",
    )
    .eq("id", attemptId)
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (error) {
    console.error("Could not load student examination.", error);
    return NextResponse.json(
      { error: "Examination could not be loaded." },
      { status: 500 },
    );
  }
  if (!attempt) {
    return NextResponse.json(
      { error: "Examination not found." },
      { status: 404 },
    );
  }
  if (!attempt.submitted_at && Date.now() >= Date.parse(attempt.deadline_at)) {
    const { error: submitError } = await supabase.rpc(
      "auto_submit_student_exam_attempt",
      { p_attempt_id: attempt.id },
    );
    if (submitError && submitError.code !== "55000") {
      console.error("Could not auto-submit expired examination.", submitError);
      return NextResponse.json(
        { error: "Expired examination could not be submitted." },
        { status: 500 },
      );
    }
  }

  const { data: latestAttempt, error: latestError } = await supabase
    .from("student_exam_attempts")
    .select(
      "id, paper_id, locale_code, duration_seconds, started_at, deadline_at, submitted_at, objective_earned_marks, objective_available_marks, manual_question_count",
    )
    .eq("id", attempt.id)
    .single();
  const { data: answers, error: answersError } = await supabase
    .from("student_exam_answers")
    .select("question_id, selected_option, written_response, saved_at")
    .eq("exam_attempt_id", attempt.id);
  if (latestError || answersError) {
    const error = latestError ?? answersError;
    console.error("Could not load examination state.", error);
    return NextResponse.json(
      { error: "Examination state could not be loaded." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { attempt: latestAttempt, answers },
    { headers: { "Cache-Control": "no-store" } },
  );
}
