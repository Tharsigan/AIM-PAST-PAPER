import { NextRequest, NextResponse } from "next/server";
import { authorizeAdminApi, hasSameOrigin } from "@/lib/admin/api-auth";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

export async function POST(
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
  const auth = await authorizeAdminApi("review:approve");
  if ("response" in auth) return auth.response;

  const supabase = await createSupabaseAuthServerClient();

  const { data: candidate, error: candError } = await supabase
    .from("imported_question_candidates")
    .select("*")
    .eq("id", candidateId)
    .single();

  if (candError || !candidate) {
    return NextResponse.json(
      { error: "Imported candidate not found." },
      { status: 404 },
    );
  }

  if (candidate.published_question_id) {
    return NextResponse.json(
      {
        error: "Candidate has already been promoted to the question bank.",
        questionId: candidate.published_question_id,
      },
      { status: 409 },
    );
  }

  if (candidate.review_status !== "approved") {
    return NextResponse.json(
      {
        error: "Only approved candidates can be promoted to the question bank.",
      },
      { status: 400 },
    );
  }

  const { data: job } = await supabase
    .from("paper_import_jobs")
    .select("*")
    .eq("id", candidate.job_id)
    .single();

  if (!job) {
    return NextResponse.json(
      { error: "Parent import job not found." },
      { status: 404 },
    );
  }

  const { data: subject } = await supabase
    .from("subjects")
    .select("id")
    .eq("slug", job.subject_slug)
    .single();

  if (!subject) {
    return NextResponse.json(
      { error: "Target subject not found." },
      { status: 404 },
    );
  }

  // Ensure paper exists (never auto-publish)
  let paperId = job.paper_id;
  if (!paperId) {
    const { data: existingPaper } = await supabase
      .from("papers")
      .select("id")
      .eq("subject_id", subject.id)
      .eq("exam_year", job.exam_year)
      .eq("paper_number", job.paper_number)
      .maybeSingle();

    if (existingPaper) {
      paperId = existingPaper.id;
    } else {
      const { data: createdPaper, error: paperErr } = await supabase
        .from("papers")
        .insert({
          subject_id: subject.id,
          exam_year: job.exam_year,
          paper_number: job.paper_number,
          paper_format: job.paper_number === 1 ? "mcq" : "mixed",
          is_published: false,
        })
        .select("id")
        .single();

      if (paperErr || !createdPaper) {
        return NextResponse.json(
          { error: "Could not create target paper record." },
          { status: 500 },
        );
      }
      paperId = createdPaper.id;
    }

    await supabase
      .from("paper_import_jobs")
      .update({ paper_id: paperId })
      .eq("id", job.id);
  }

  const options = Array.isArray(candidate.options_json)
    ? (candidate.options_json as Array<{ optionNumber: number; text: string }>)
    : [];

  if (candidate.kind === "mcq" && options.length !== 5) {
    return NextResponse.json(
      {
        error:
          "MCQ candidates must have exactly 5 options before promoting to the question bank.",
      },
      { status: 400 },
    );
  }

  await supabase
    .from("paper_languages")
    .upsert(
      { paper_id: paperId, locale_code: job.locale_code },
      { onConflict: "paper_id,locale_code" },
    );

  const slug = `q${candidate.question_number}-${candidate.id.slice(0, 8)}`;

  const { data: savedQuestionId, error: saveErr } = await supabase.rpc(
    "admin_save_question",
    {
      p_question_id: null,
      p_question: {
        paperId,
        parentQuestionId: null,
        slug,
        questionNumber: candidate.question_number,
        displayOrder: candidate.display_order,
        kind: candidate.kind,
        marks: candidate.marks ?? null,
        difficulty: null,
        translations: {
          [job.locale_code]: {
            shortTitle: `${job.exam_year} P${job.paper_number} Q${candidate.question_number}`,
            contentBlocks: [{ type: "paragraph", text: candidate.stem_text }],
          },
        },
        options: options.map((opt) => ({
          optionNumber: opt.optionNumber,
          translations: {
            [job.locale_code]: [{ type: "paragraph", text: opt.text }],
          },
        })),
        answer: candidate.correct_option_number
          ? {
              correctOptionNumber: candidate.correct_option_number,
              answerData: [],
              translations: candidate.explanation_text
                ? {
                    [job.locale_code]: {
                      solutionBlocks: [
                        { type: "paragraph", text: candidate.explanation_text },
                      ],
                      markingSchemeBlocks: [],
                    },
                  }
                : {},
            }
          : undefined,
        unitIds: [],
      },
    },
  );

  if (saveErr || !savedQuestionId) {
    return NextResponse.json(
      { error: "Could not promote candidate into question bank." },
      { status: 500 },
    );
  }

  await supabase
    .from("imported_question_candidates")
    .update({
      published_question_id: savedQuestionId,
      review_status: "published",
      updated_at: new Date().toISOString(),
    })
    .eq("id", candidateId);

  return NextResponse.json({ questionId: savedQuestionId });
}
