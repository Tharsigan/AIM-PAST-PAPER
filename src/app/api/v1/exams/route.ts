import { NextResponse } from "next/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { studentExamStartSchema } from "@/lib/student/validation";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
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
  const parsed = studentExamStartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Examination settings are invalid." },
      { status: 400 },
    );
  }
  if (!getSupabaseEnv()) {
    return NextResponse.json(
      { error: "Examinations are unavailable." },
      { status: 503 },
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to start an examination." },
      { status: 401 },
    );
  }
  const { data, error } = await supabase.rpc("start_student_exam_attempt", {
    p_paper_id: parsed.data.paperId,
    p_locale: parsed.data.locale,
  });
  if (error) {
    if (error.code === "55000") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error.code === "42501") {
      return NextResponse.json(
        { error: "Sign in to start an examination." },
        { status: 401 },
      );
    }
    if (error.code === "22023") {
      return NextResponse.json(
        { error: "Examination settings are invalid." },
        { status: 400 },
      );
    }
    console.error("Could not start student examination.", error);
    return NextResponse.json(
      { error: "Examination could not be started." },
      { status: 500 },
    );
  }

  return NextResponse.json(data, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}
