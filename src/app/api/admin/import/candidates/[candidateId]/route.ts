import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import type { Database } from "@/lib/supabase/database.types";

const patchCandidateSchema = z
  .object({
    stemText: z.string().trim().min(1).max(20000).optional(),
    correctOptionNumber: z.number().int().min(1).max(5).nullable().optional(),
    explanationText: z.string().max(20000).nullable().optional(),
    topicHint: z.string().max(200).nullable().optional(),
    marks: z.number().int().min(0).max(200).nullable().optional(),
    reviewStatus: z
      .enum(["imported", "pending_review", "approved", "rejected"])
      .optional(),
    reviewerNotes: z.string().max(2000).nullable().optional(),
  })
  .strict();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ candidateId: string }> },
) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const { candidateId } = await context.params;
  const auth = await authorizeAdminApi("content:write");
  if ("response" in auth) return auth.response;

  const supabase = await createSupabaseAuthServerClient();

  const body = await request.json().catch(() => null);
  const parsed = patchCandidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid candidate update payload." },
      { status: 400 },
    );
  }

  const updates: Database["public"]["Tables"]["imported_question_candidates"]["Update"] =
    {
      updated_at: new Date().toISOString(),
    };
  if (parsed.data.stemText !== undefined)
    updates.stem_text = parsed.data.stemText;
  if (parsed.data.correctOptionNumber !== undefined) {
    updates.correct_option_number = parsed.data.correctOptionNumber;
  }
  if (parsed.data.explanationText !== undefined) {
    updates.explanation_text = parsed.data.explanationText;
  }
  if (parsed.data.topicHint !== undefined)
    updates.topic_hint = parsed.data.topicHint;
  if (parsed.data.marks !== undefined) updates.marks = parsed.data.marks;
  if (parsed.data.reviewStatus !== undefined) {
    updates.review_status = parsed.data.reviewStatus;
  }
  if (parsed.data.reviewerNotes !== undefined) {
    updates.reviewer_notes = parsed.data.reviewerNotes;
  }

  const { data, error } = await supabase
    .from("imported_question_candidates")
    .update(updates)
    .eq("id", candidateId)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Could not update imported candidate." },
      { status: 500 },
    );
  }

  return NextResponse.json({ candidate: data });
}
