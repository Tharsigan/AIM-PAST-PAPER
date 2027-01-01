import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import {
  detectLanguage,
  parseAnswerKeyText,
  segmentPaperText,
} from "@/lib/ingestion/parser";

const createJobSchema = z
  .object({
    subjectSlug: z.enum([
      "physics",
      "chemistry",
      "combined-mathematics",
      "pure-mathematics",
      "applied-mathematics",
    ]),
    examYear: z.number().int().min(1980).max(2030),
    paperNumber: z.number().int().min(1).max(3),
    localeCode: z.enum(["en", "ta"]).optional(),
    extractionMethod: z.enum(["pdf_text", "ocr", "hybrid"]).default("pdf_text"),
    sourceFilename: z.string().trim().min(1).max(255),
    sourceReference: z.string().trim().min(3).max(400),
    rawText: z.string().trim().min(10).max(500_000),
    answerKeyText: z.string().max(50_000).optional(),
  })
  .strict();

export async function GET() {
  const auth = await authorizeAdminApi("source:read");
  if ("response" in auth) return auth.response;

  const supabase = await createSupabaseAuthServerClient();
  const { data: jobs, error } = await supabase
    .from("paper_import_jobs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load import jobs." },
      { status: 500 },
    );
  }

  return NextResponse.json({ jobs: jobs ?? [] });
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const auth = await authorizeAdminApi("source:write");
  if ("response" in auth) return auth.response;

  const supabase = await createSupabaseAuthServerClient();

  const body = await request.json().catch(() => null);
  const parsed = createJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid import job payload.", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const detectedLocale = input.localeCode ?? detectLanguage(input.rawText);
  const segmented = segmentPaperText(input.rawText, input.paperNumber);
  const answerMap = input.answerKeyText
    ? parseAnswerKeyText(input.answerKeyText)
    : new Map<string, number>();

  const { data: job, error: jobError } = await supabase
    .from("paper_import_jobs")
    .insert({
      locale_code: detectedLocale,
      subject_slug: input.subjectSlug,
      exam_year: input.examYear,
      paper_number: input.paperNumber,
      extraction_method: input.extractionMethod,
      status: segmented.length > 0 ? "extracted" : "failed",
      source_filename: input.sourceFilename,
      source_reference: input.sourceReference,
      raw_text: input.rawText,
      extracted_count: segmented.length,
      verified_count: 0,
      error_message:
        segmented.length === 0
          ? "No numbered questions could be segmented from the provided text."
          : null,
      created_by: auth.admin.userId,
    })
    .select("*")
    .single();

  if (jobError || !job) {
    return NextResponse.json(
      { error: "Could not create import job." },
      { status: 500 },
    );
  }

  if (segmented.length > 0) {
    const candidateRows = segmented.map((item) => ({
      job_id: job.id,
      question_number: item.questionNumber,
      display_order: item.displayOrder,
      kind: item.kind,
      marks: item.marks,
      stem_text: item.stemText,
      options_json: item.options,
      math_expressions: item.mathExpressions,
      has_diagram_hint: item.hasDiagramHint,
      has_table_hint: item.hasTableHint,
      correct_option_number: answerMap.get(item.questionNumber) ?? null,
      confidence_score: item.confidenceScore,
      review_status: "imported" as const,
    }));

    const { error: candidatesError } = await supabase
      .from("imported_question_candidates")
      .insert(candidateRows);

    if (candidatesError) {
      return NextResponse.json(
        { error: "Import job created, but saving candidates failed." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json(
    { job, extractedCount: segmented.length },
    { status: 201 },
  );
}
