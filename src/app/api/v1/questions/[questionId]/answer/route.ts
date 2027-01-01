import { NextResponse } from "next/server";
import { z } from "zod";
import { isLocale } from "@/lib/i18n/config";
import {
  parseQuestionAnswerResult,
  parseStudentPracticeResult,
} from "@/lib/question-bank/content";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

const requestSchema = z
  .object({
    locale: z.string().refine(isLocale),
    optionNumber: z.number().int().min(1).max(5).optional(),
    writtenResponse: z.string().max(10000).optional(),
    examAttemptId: z.uuid().optional(),
  })
  .strict();

type RouteParams = Promise<{ questionId: string }>;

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
  const { questionId } = await params;
  if (!z.uuid().safeParse(questionId).success) {
    return NextResponse.json(
      { error: "Invalid question ID." },
      { status: 400 },
    );
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsedBody = requestSchema.safeParse(requestBody);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Invalid answer request." },
      { status: 400 },
    );
  }

  if (!getSupabaseEnv()) {
    return NextResponse.json(
      { error: "Question answers are temporarily unavailable." },
      { status: 503 },
    );
  }

  const client = await createSupabaseAuthServerClient();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) {
    return NextResponse.json(
      { error: "Sign in to submit a practice answer." },
      { status: 401 },
    );
  }

  const examAttemptId = parsedBody.data.examAttemptId;
  const result = examAttemptId
    ? await (async () => {
        const { data: attempt, error: attemptError } = await client
          .from("student_exam_attempts")
          .select("id, paper_id, locale_code, submitted_at")
          .eq("id", examAttemptId)
          .eq("user_id", userData.user.id)
          .maybeSingle();
        if (attemptError) {
          console.error(
            "Could not verify examination answer access.",
            attemptError,
          );
          return { data: null, error: attemptError };
        }
        if (
          !attempt ||
          !attempt.submitted_at ||
          attempt.locale_code !== parsedBody.data.locale
        ) {
          return {
            data: null,
            error: { code: "55000", message: "Submit the examination first." },
          };
        }
        const { data: question, error: questionError } = await client
          .from("questions")
          .select("id")
          .eq("id", questionId)
          .eq("paper_id", attempt.paper_id)
          .eq("is_published", true)
          .maybeSingle();
        if (questionError) {
          console.error(
            "Could not verify examination question.",
            questionError,
          );
          return { data: null, error: questionError };
        }
        if (!question) {
          return {
            data: null,
            error: { code: "P0002", message: "Question not found." },
          };
        }
        return client.rpc("submit_question_answer", {
          p_question_id: questionId,
          p_locale: attempt.locale_code,
          p_option_number: parsedBody.data.optionNumber ?? null,
        });
      })()
    : await client.rpc("record_student_practice_attempt", {
        p_question_id: questionId,
        p_locale: parsedBody.data.locale,
        p_option_number: parsedBody.data.optionNumber ?? null,
        p_written_response: parsedBody.data.writtenResponse ?? null,
      });
  const { data, error } = result;

  if (error) {
    if (error.code === "22023") {
      return NextResponse.json(
        { error: "Invalid answer request." },
        { status: 400 },
      );
    }
    if (error.code === "55000") {
      return NextResponse.json(
        { error: "The answer is not available yet." },
        { status: 409 },
      );
    }
    console.error("Could not retrieve the published question answer.", error);
    return NextResponse.json(
      { error: "The answer could not be loaded." },
      { status: 500 },
    );
  }

  if (data === null) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  const getPublicImageUrl = (path: string) =>
    client.storage.from("question-media").getPublicUrl(path).data.publicUrl;
  const answer = examAttemptId
    ? parseQuestionAnswerResult(data, getPublicImageUrl)
    : parseStudentPracticeResult(data, getPublicImageUrl);

  return NextResponse.json(answer);
}
