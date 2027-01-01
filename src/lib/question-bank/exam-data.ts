import "server-only";

import { subjectSlugs } from "@/lib/catalog/subjects";
import type { Locale } from "@/lib/i18n/config";
import { parseContentBlocks } from "./content";
import { getPublishedPaperPage } from "./public-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function getPublishedExamPaper(paperId: string, locale: Locale) {
  if (!getSupabaseEnv()) return null;
  const supabase = createSupabaseServerClient();
  const { data: paperRow, error: paperError } = await supabase
    .from("papers")
    .select("id, subject_id, exam_year, paper_number")
    .eq("id", paperId)
    .eq("is_published", true)
    .maybeSingle();
  if (paperError) {
    throw new Error("Could not load examination paper.", {
      cause: paperError,
    });
  }
  if (!paperRow) return null;

  const { data: subject, error: subjectError } = await supabase
    .from("subjects")
    .select("slug")
    .eq("id", paperRow.subject_id)
    .eq("is_active", true)
    .maybeSingle();
  if (subjectError) {
    throw new Error("Could not load examination subject.", {
      cause: subjectError,
    });
  }
  const subjectSlug = subject
    ? subjectSlugs.find((slug) => slug === subject.slug)
    : undefined;
  if (!subjectSlug) return null;

  const paperPage = await getPublishedPaperPage(
    subjectSlug,
    paperRow.exam_year,
    paperRow.paper_number,
    locale,
  );
  if (!paperPage) return null;
  const availableQuestions = paperPage.questions.filter(
    (question) => question.available && question.contentBlocks,
  );
  if (!availableQuestions.length) return null;

  const questionIds = availableQuestions.map((question) => question.id);
  const { data: optionRows, error: optionsError } = await supabase
    .from("question_options")
    .select("question_id, option_number, display_order")
    .in("question_id", questionIds)
    .order("display_order");
  if (optionsError) {
    throw new Error("Could not load examination answer choices.", {
      cause: optionsError,
    });
  }

  const optionTranslations = optionRows.length
    ? await supabase
        .from("question_option_translations")
        .select("question_id, option_number, content_blocks")
        .eq("locale_code", locale)
        .in("question_id", [
          ...new Set(optionRows.map((option) => option.question_id)),
        ])
    : { data: [], error: null };
  if (optionTranslations.error) {
    throw new Error("Could not load translated examination options.", {
      cause: optionTranslations.error,
    });
  }

  const contentByOption = new Map(
    optionTranslations.data.map((option) => [
      `${option.question_id}:${option.option_number}`,
      option.content_blocks,
    ]),
  );
  const optionsByQuestion = new Map<
    string,
    Array<{
      optionNumber: number;
      contentBlocks: ReturnType<typeof parseContentBlocks>;
    }>
  >();
  const getImageUrl = (path: string) =>
    supabase.storage.from("question-media").getPublicUrl(path).data.publicUrl;
  for (const option of optionRows) {
    const blocks = contentByOption.get(
      `${option.question_id}:${option.option_number}`,
    );
    if (!blocks) continue;
    const list = optionsByQuestion.get(option.question_id) ?? [];
    list.push({
      optionNumber: option.option_number,
      contentBlocks: parseContentBlocks(blocks, getImageUrl),
    });
    optionsByQuestion.set(option.question_id, list);
  }

  return {
    paper: paperPage.paper,
    questions: availableQuestions.flatMap((question) => {
      if (!question.contentBlocks) return [];
      return [
        {
          id: question.id,
          slug: question.slug,
          questionNumber: question.questionNumber,
          kind: question.kind,
          marks: question.marks,
          contentBlocks: parseContentBlocks(
            question.contentBlocks,
            getImageUrl,
          ),
          options: optionsByQuestion.get(question.id) ?? [],
        },
      ];
    }),
  };
}
