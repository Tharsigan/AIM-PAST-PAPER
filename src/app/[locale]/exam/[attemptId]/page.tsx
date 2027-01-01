import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ExamWorkspace } from "@/components/student/exam-workspace";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getPublishedExamPaper } from "@/lib/question-bank/exam-data";
import { requireStudent } from "@/lib/student/auth";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

export default async function StudentExamPage({
  params,
}: {
  params: Promise<{ locale: string; attemptId: string }>;
}) {
  await connection();
  const { locale: localeParam, attemptId } = await params;
  if (!isLocale(localeParam)) notFound();
  const student = await requireStudent(localeParam);
  const supabase = await createSupabaseAuthServerClient();
  const { data: initialAttempt, error: attemptError } = await supabase
    .from("student_exam_attempts")
    .select(
      "id, user_id, paper_id, locale_code, duration_seconds, started_at, submitted_at, objective_earned_marks, objective_available_marks, manual_question_count",
    )
    .eq("id", attemptId)
    .eq("user_id", student.userId)
    .maybeSingle();
  if (attemptError) {
    throw new Error("Could not load the student examination.", {
      cause: attemptError,
    });
  }
  if (!initialAttempt) notFound();
  if (initialAttempt.locale_code !== localeParam) {
    redirect(`/${initialAttempt.locale_code}/exam/${initialAttempt.id}`);
  }

  const { error: autoSubmitError } = await supabase.rpc(
    "auto_submit_student_exam_attempt",
    { p_attempt_id: initialAttempt.id },
  );
  if (autoSubmitError && autoSubmitError.code !== "55000") {
    throw new Error("Could not auto-submit the expired examination.", {
      cause: autoSubmitError,
    });
  }

  const { data: attempt, error: latestAttemptError } = await supabase
    .from("student_exam_attempts")
    .select(
      "id, paper_id, locale_code, deadline_at, submitted_at, objective_earned_marks, objective_available_marks, manual_question_count",
    )
    .eq("id", initialAttempt.id)
    .eq("user_id", student.userId)
    .single();
  if (latestAttemptError) {
    throw new Error("Could not load the latest examination state.", {
      cause: latestAttemptError,
    });
  }

  const paper = await getPublishedExamPaper(
    attempt.paper_id,
    attempt.locale_code,
  );
  if (!paper) notFound();
  const { data: answerRows, error: answersError } = await supabase
    .from("student_exam_answers")
    .select("question_id, selected_option, written_response")
    .eq("exam_attempt_id", attempt.id);
  if (answersError) {
    throw new Error("Could not load saved examination answers.", {
      cause: answersError,
    });
  }

  const messages = getMessages(localeParam);
  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-12">
        <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
          {paper.paper.subjectName} · {paper.paper.examYear}
        </p>
        <h1 className="text-foreground mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {messages.student.examTitle}
        </h1>
        <p className="text-muted mt-2 text-sm">
          {paper.paper.subjectName} · {paper.paper.examYear} ·{" "}
          {messages.subjects.paperLabel.replace(
            "{number}",
            String(paper.paper.paperNumber),
          )}
        </p>
        <ExamWorkspace
          initialAnswers={answerRows.map((answer) => ({
            questionId: answer.question_id,
            selectedOption: answer.selected_option,
            writtenResponse: answer.written_response,
          }))}
          initialAttempt={attempt}
          locale={attempt.locale_code}
          messages={messages}
          questions={paper.questions}
        />
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
