import { NextResponse } from "next/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { studentProfileInputSchema } from "@/lib/student/validation";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

export async function PATCH(request: Request) {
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

  const parsed = studentProfileInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Profile settings are invalid." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to update your profile." },
      { status: 401 },
    );
  }

  if (parsed.data.preferredSubjectId) {
    const { data: subject, error: subjectError } = await supabase
      .from("subjects")
      .select("id")
      .eq("id", parsed.data.preferredSubjectId)
      .eq("is_active", true)
      .maybeSingle();
    if (subjectError) {
      console.error(
        "Could not verify preferred student subject.",
        subjectError,
      );
      return NextResponse.json(
        { error: "Profile settings could not be saved." },
        { status: 500 },
      );
    }
    if (!subject) {
      return NextResponse.json(
        { error: "Preferred subject is unavailable." },
        { status: 400 },
      );
    }
  }

  const { data, error } = await supabase
    .from("student_profiles")
    .update({
      display_name: parsed.data.displayName,
      preferred_locale: parsed.data.preferredLocale,
      preferred_subject_id: parsed.data.preferredSubjectId,
    })
    .eq("user_id", authData.user.id)
    .select("user_id, display_name, preferred_locale, preferred_subject_id")
    .maybeSingle();
  if (error) {
    console.error("Could not update student profile.", error);
    return NextResponse.json(
      { error: "Profile settings could not be saved." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: "Student profile was not found." },
      { status: 404 },
    );
  }

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
