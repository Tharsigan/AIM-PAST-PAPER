import { NextResponse } from "next/server";
import { authorizeAdminApi } from "@/lib/admin/api-auth";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await context.params;
  const auth = await authorizeAdminApi("source:read");
  if ("response" in auth) return auth.response;

  const supabase = await createSupabaseAuthServerClient();
  const { data: candidates, error } = await supabase
    .from("imported_question_candidates")
    .select("*")
    .eq("job_id", jobId)
    .order("display_order", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load candidates." },
      { status: 500 },
    );
  }

  return NextResponse.json({ candidates: candidates ?? [] });
}
