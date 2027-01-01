import { NextResponse } from "next/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { studentCollectionInputSchema } from "@/lib/student/validation";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

export async function GET() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to view collections." },
      { status: 401 },
    );
  }

  const { data: collections, error } = await supabase
    .from("student_collections")
    .select("id, name, created_at")
    .eq("user_id", authData.user.id)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Could not load student collections.", error);
    return NextResponse.json(
      { error: "Collections could not be loaded." },
      { status: 500 },
    );
  }

  return NextResponse.json(collections, {
    headers: { "Cache-Control": "no-store" },
  });
}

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
  const parsed = studentCollectionInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Collection name is invalid." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Sign in to create collections." },
      { status: 401 },
    );
  }

  const { data, error } = await supabase
    .from("student_collections")
    .insert({ user_id: authData.user.id, name: parsed.data.name })
    .select("id, name, created_at")
    .single();
  if (error) {
    console.error("Could not create student collection.", error);
    return NextResponse.json(
      { error: "Collection could not be created." },
      { status: 500 },
    );
  }

  return NextResponse.json(data, {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}
