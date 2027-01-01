import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

type RouteParams = Promise<{ attemptId: string }>;

export async function POST(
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
  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to submit the examination." },
      { status: 401 },
    );
  }
  const { data, error } = await supabase.rpc("submit_student_exam_attempt", {
    p_attempt_id: attemptId,
  });
  if (error) {
    if (error.code === "P0002") {
      return NextResponse.json(
        { error: "Examination not found." },
        { status: 404 },
      );
    }
    if (error.code === "42501") {
      return NextResponse.json(
        { error: "You cannot submit this examination." },
        { status: 403 },
      );
    }
    console.error("Could not submit student examination.", error);
    return NextResponse.json(
      { error: "Examination could not be submitted." },
      { status: 500 },
    );
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
