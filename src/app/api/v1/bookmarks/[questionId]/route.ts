import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

type RouteParams = Promise<{ questionId: string }>;

async function getStudentClient() {
  const supabase = await createSupabaseAuthServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { supabase, user: data.user };
}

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
  const { questionId } = await params;
  if (!z.uuid().safeParse(questionId).success) {
    return NextResponse.json(
      { error: "Invalid question ID." },
      { status: 400 },
    );
  }

  const current = await getStudentClient();
  if (!current) {
    return NextResponse.json(
      { error: "Sign in to save questions." },
      { status: 401 },
    );
  }

  const { error } = await current.supabase
    .from("student_question_bookmarks")
    .upsert(
      { user_id: current.user.id, question_id: questionId },
      { onConflict: "user_id,question_id", ignoreDuplicates: true },
    );
  if (error) {
    if (error.code === "42501" || error.code === "23503") {
      return NextResponse.json(
        { error: "Only published questions can be bookmarked." },
        { status: 404 },
      );
    }
    console.error("Could not save student question bookmark.", error);
    return NextResponse.json(
      { error: "Bookmark could not be saved." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { bookmarked: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(
  request: Request,
  { params }: { params: RouteParams },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }
  const { questionId } = await params;
  if (!z.uuid().safeParse(questionId).success) {
    return NextResponse.json(
      { error: "Invalid question ID." },
      { status: 400 },
    );
  }

  const current = await getStudentClient();
  if (!current) {
    return NextResponse.json(
      { error: "Sign in to manage bookmarks." },
      { status: 401 },
    );
  }

  const { error } = await current.supabase
    .from("student_question_bookmarks")
    .delete()
    .eq("user_id", current.user.id)
    .eq("question_id", questionId);
  if (error) {
    console.error("Could not remove student question bookmark.", error);
    return NextResponse.json(
      { error: "Bookmark could not be removed." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { bookmarked: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}
