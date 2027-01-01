import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

type RouteParams = Promise<{ collectionId: string }>;
const questionBodySchema = z.object({ questionId: z.uuid() }).strict();

async function parseRequest(request: Request) {
  try {
    const parsed = questionBodySchema.safeParse(await request.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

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
  const { collectionId } = await params;
  if (!z.uuid().safeParse(collectionId).success) {
    return NextResponse.json(
      { error: "Invalid collection ID." },
      { status: 400 },
    );
  }
  const body = await parseRequest(request);
  if (!body) {
    return NextResponse.json(
      { error: "Invalid collection question." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to update collections." },
      { status: 401 },
    );
  }
  const { error } = await supabase.from("student_collection_questions").upsert(
    {
      collection_id: collectionId,
      question_id: body.questionId,
      user_id: authData.user.id,
    },
    { onConflict: "collection_id,question_id", ignoreDuplicates: true },
  );
  if (error) {
    if (error.code === "42501" || error.code === "23503") {
      return NextResponse.json(
        { error: "Collection or published question not found." },
        { status: 404 },
      );
    }
    console.error("Could not add question to student collection.", error);
    return NextResponse.json(
      { error: "Question could not be added." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { saved: true },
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
  const { collectionId } = await params;
  if (!z.uuid().safeParse(collectionId).success) {
    return NextResponse.json(
      { error: "Invalid collection ID." },
      { status: 400 },
    );
  }
  const body = await parseRequest(request);
  if (!body) {
    return NextResponse.json(
      { error: "Invalid collection question." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to update collections." },
      { status: 401 },
    );
  }
  const { error } = await supabase
    .from("student_collection_questions")
    .delete()
    .eq("collection_id", collectionId)
    .eq("question_id", body.questionId)
    .eq("user_id", authData.user.id);
  if (error) {
    console.error("Could not remove question from student collection.", error);
    return NextResponse.json(
      { error: "Question could not be removed." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { saved: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}
