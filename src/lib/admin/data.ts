import "server-only";

import { connection } from "next/server";
import type { Locale } from "@/lib/i18n/config";
import { subjectSlugs, type SubjectSlug } from "@/lib/catalog/subjects";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import type { Database } from "@/lib/supabase/database.types";
import type { AdminRole, QuestionWorkflowStatus } from "./authorization";

type SupabaseClient = Awaited<
  ReturnType<typeof createSupabaseAuthServerClient>
>;
type QuestionRow = Database["public"]["Tables"]["questions"]["Row"];
type PaperRow = Database["public"]["Tables"]["papers"]["Row"];

const pageSize = 1000;
const examYears = Array.from({ length: 11 }, (_, index) => 2016 + index);
const languageCodes: Locale[] = ["en", "ta"];

async function createRequestAdminClient() {
  await connection();
  return createSupabaseAuthServerClient();
}

async function loadQuestions(supabase: SupabaseClient) {
  const rows: Array<Pick<QuestionRow, "id" | "paper_id" | "workflow_status">> =
    [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("questions")
      .select("id, paper_id, workflow_status")
      .order("display_order")
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) {
      throw new Error("Could not load question coverage data.", {
        cause: error,
      });
    }
    rows.push(...data);
    if (data.length < pageSize) {
      return rows;
    }
  }
}

async function loadQuestionTranslations(supabase: SupabaseClient) {
  const rows: Array<
    Pick<
      Database["public"]["Tables"]["question_translations"]["Row"],
      "question_id" | "locale_code" | "content_blocks"
    >
  > = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("question_translations")
      .select("question_id, locale_code, content_blocks")
      .order("question_id")
      .order("locale_code")
      .range(from, from + pageSize - 1);
    if (error) {
      throw new Error("Could not load question translation coverage.", {
        cause: error,
      });
    }
    rows.push(...data);
    if (data.length < pageSize) {
      return rows;
    }
  }
}

export async function getAdminDashboardData() {
  const supabase = await createRequestAdminClient();
  const [
    subjectsResult,
    papersResult,
    publishedPapersResult,
    questionsResult,
    draftQuestionsResult,
    reviewQuestionsResult,
    approvedQuestionsResult,
    publishedQuestionsResult,
    coverage,
  ] = await Promise.all([
    supabase.from("subjects").select("id", { count: "exact", head: true }),
    supabase.from("papers").select("id", { count: "exact", head: true }),
    supabase
      .from("papers")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
    supabase.from("questions").select("id", { count: "exact", head: true }),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("workflow_status", "draft"),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("workflow_status", "review"),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("workflow_status", "approved"),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("workflow_status", "published"),
    getCoverageMatrix(supabase),
  ]);
  const statisticResults = [
    subjectsResult,
    papersResult,
    publishedPapersResult,
    questionsResult,
    draftQuestionsResult,
    reviewQuestionsResult,
    approvedQuestionsResult,
    publishedQuestionsResult,
  ];
  const failedResult = statisticResults.find((result) => result.error);
  if (failedResult?.error) {
    throw new Error("Could not load administrator overview statistics.", {
      cause: failedResult.error,
    });
  }

  return {
    totalSubjects: subjectsResult.count ?? 0,
    totalPapers: papersResult.count ?? 0,
    publishedPapers: publishedPapersResult.count ?? 0,
    totalQuestions: questionsResult.count ?? 0,
    publishedQuestions: publishedQuestionsResult.count ?? 0,
    draftQuestions: draftQuestionsResult.count ?? 0,
    pendingReviews: reviewQuestionsResult.count ?? 0,
    approvedQuestions: approvedQuestionsResult.count ?? 0,
    coverage,
  };
}

export type CoverageCell = {
  subjectSlug: SubjectSlug;
  examYear: number;
  paperNumber: 1 | 2;
  locale: Locale;
  paperExists: boolean;
  paperPublished: boolean;
  totalQuestions: number;
  publishedQuestions: number;
  translatedQuestions: number;
  unpublishedQuestions: number;
  missingTranslations: number;
  completionPercent: number;
};

export async function getCoverageMatrix(
  supabase: SupabaseClient,
): Promise<{ cells: CoverageCell[]; averagePercent: number }> {
  const [subjectResult, paperResult, questionRows, translations] =
    await Promise.all([
      supabase.from("subjects").select("id, slug").eq("is_active", true),
      supabase
        .from("papers")
        .select("id, subject_id, exam_year, paper_number, is_published"),
      loadQuestions(supabase),
      loadQuestionTranslations(supabase),
    ]);

  if (subjectResult.error) {
    throw new Error("Could not load coverage subjects.", {
      cause: subjectResult.error,
    });
  }
  if (paperResult.error) {
    throw new Error("Could not load coverage papers.", {
      cause: paperResult.error,
    });
  }

  const validSubjects = subjectResult.data.flatMap((subject) => {
    const slug = subjectSlugs.find((candidate) => candidate === subject.slug);
    return slug ? [{ id: subject.id, slug }] : [];
  });
  const paperByKey = new Map<
    string,
    Pick<
      PaperRow,
      "id" | "subject_id" | "exam_year" | "paper_number" | "is_published"
    >
  >();
  const subjectSlugById = new Map<string, SubjectSlug>(
    validSubjects.map((subject) => [subject.id, subject.slug]),
  );
  paperResult.data.forEach((paper) => {
    const subjectSlug = subjectSlugById.get(paper.subject_id);
    if (subjectSlug) {
      paperByKey.set(
        coverageKey(subjectSlug, paper.exam_year, paper.paper_number),
        paper,
      );
    }
  });

  const questionsByPaper = new Map<string, typeof questionRows>();
  questionRows.forEach((question) => {
    const rows = questionsByPaper.get(question.paper_id) ?? [];
    rows.push(question);
    questionsByPaper.set(question.paper_id, rows);
  });
  const translatedByLocale = new Map<Locale, Set<string>>(
    languageCodes.map((locale) => [locale, new Set<string>()]),
  );
  translations.forEach((translation) => {
    if (translation.locale_code !== "en" && translation.locale_code !== "ta") {
      return;
    }
    if (
      Array.isArray(translation.content_blocks) &&
      translation.content_blocks.length > 0
    ) {
      translatedByLocale
        .get(translation.locale_code)
        ?.add(translation.question_id);
    }
  });

  const cells: CoverageCell[] = [];
  subjectSlugs.forEach((subjectSlug) => {
    examYears.forEach((examYear) => {
      ([1, 2] as const).forEach((paperNumber) => {
        const paper = paperByKey.get(
          coverageKey(subjectSlug, examYear, paperNumber),
        );
        const questions = paper ? (questionsByPaper.get(paper.id) ?? []) : [];
        const published = questions.filter(
          (question) => question.workflow_status === "published",
        );

        languageCodes.forEach((locale) => {
          const translatedIds = translatedByLocale.get(locale) ?? new Set();
          const translatedQuestions = published.filter((question) =>
            translatedIds.has(question.id),
          ).length;
          const totalQuestions = questions.length;
          const completionPercent =
            !paper?.is_published || totalQuestions === 0
              ? 0
              : Math.round((translatedQuestions / totalQuestions) * 100);
          cells.push({
            subjectSlug,
            examYear,
            paperNumber,
            locale,
            paperExists: Boolean(paper),
            paperPublished: paper?.is_published ?? false,
            totalQuestions,
            publishedQuestions: published.length,
            translatedQuestions,
            unpublishedQuestions: totalQuestions - published.length,
            missingTranslations: published.length - translatedQuestions,
            completionPercent,
          });
        });
      });
    });
  });

  return {
    cells,
    averagePercent: Math.round(
      cells.reduce((sum, cell) => sum + cell.completionPercent, 0) /
        Math.max(1, cells.length),
    ),
  };
}

function coverageKey(
  subjectSlug: SubjectSlug,
  examYear: number,
  paperNumber: number,
) {
  return `${subjectSlug}:${examYear}:${paperNumber}`;
}

export async function getAdminSubjects() {
  const supabase = await createRequestAdminClient();
  const { data: subjects, error } = await supabase
    .from("subjects")
    .select("id, slug")
    .eq("is_active", true)
    .order("sort_order");
  if (error) {
    throw new Error("Could not load subjects for the administrator.", {
      cause: error,
    });
  }
  if (!subjects.length) {
    return [];
  }

  const { data: translations, error: translationsError } = await supabase
    .from("subject_translations")
    .select("subject_id, locale_code, name")
    .in(
      "subject_id",
      subjects.map((subject) => subject.id),
    );
  if (translationsError) {
    throw new Error("Could not load administrator subject translations.", {
      cause: translationsError,
    });
  }

  return subjects.flatMap((subject) => {
    const slug = subjectSlugs.find((candidate) => candidate === subject.slug);
    if (!slug) {
      return [];
    }
    return [
      {
        id: subject.id,
        slug,
        translations: Object.fromEntries(
          translations
            .filter((translation) => translation.subject_id === subject.id)
            .map((translation) => [translation.locale_code, translation.name]),
        ) as Partial<Record<Locale, string>>,
      },
    ];
  });
}

export async function getAdminPaperList() {
  const supabase = await createRequestAdminClient();
  const { data: papers, error } = await supabase
    .from("papers")
    .select(
      "id, subject_id, exam_year, paper_number, paper_format, is_published",
    )
    .order("exam_year", { ascending: false })
    .order("paper_number");
  if (error) {
    throw new Error("Could not load papers for the administrator.", {
      cause: error,
    });
  }
  const [subjects, languageResult] = await Promise.all([
    getAdminSubjects(),
    papers.length > 0
      ? supabase
          .from("paper_languages")
          .select("paper_id, locale_code")
          .in(
            "paper_id",
            papers.map((paper) => paper.id),
          )
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (languageResult.error) {
    throw new Error("Could not load paper language settings.", {
      cause: languageResult.error,
    });
  }
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const languagesByPaper = new Map<string, Locale[]>();
  languageResult.data.forEach(({ paper_id, locale_code }) => {
    const locales = languagesByPaper.get(paper_id) ?? [];
    locales.push(locale_code);
    languagesByPaper.set(paper_id, locales);
  });
  return papers.map((paper) => ({
    ...paper,
    subject: subjectById.get(paper.subject_id) ?? null,
    languages: languagesByPaper.get(paper.id) ?? [],
  }));
}

export async function getAdminQuestionList(
  page = 1,
  workflowStatus?: QuestionWorkflowStatus,
) {
  const supabase = await createRequestAdminClient();
  const pageLength = 50;
  let query = supabase
    .from("questions")
    .select(
      "id, paper_id, slug, question_number, display_order, kind, marks, workflow_status, is_published",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("id");
  if (workflowStatus) {
    query = query.eq("workflow_status", workflowStatus);
  }
  const {
    data: questions,
    count,
    error,
  } = await query.range((page - 1) * pageLength, page * pageLength - 1);
  if (error) {
    throw new Error("Could not load questions for the administrator.", {
      cause: error,
    });
  }
  if (!questions.length) {
    return {
      questions: [],
      totalCount: count ?? 0,
      totalPages: Math.ceil((count ?? 0) / pageLength),
    };
  }

  const paperIds = [...new Set(questions.map((question) => question.paper_id))];
  const [paperResult, translationResult] = await Promise.all([
    supabase
      .from("papers")
      .select("id, subject_id, exam_year, paper_number")
      .in("id", paperIds),
    supabase
      .from("question_translations")
      .select("question_id, locale_code, content_blocks")
      .in(
        "question_id",
        questions.map((question) => question.id),
      ),
  ]);
  if (paperResult.error) {
    throw new Error("Could not load papers for question records.", {
      cause: paperResult.error,
    });
  }
  if (translationResult.error) {
    throw new Error("Could not load question translations.", {
      cause: translationResult.error,
    });
  }

  const papers = new Map(paperResult.data.map((paper) => [paper.id, paper]));
  const subjects = new Map(
    (await getAdminSubjects()).map((subject) => [subject.id, subject]),
  );
  const localeByQuestion = new Map<string, Set<Locale>>();
  translationResult.data.forEach((translation) => {
    if (
      (translation.locale_code === "en" || translation.locale_code === "ta") &&
      Array.isArray(translation.content_blocks) &&
      translation.content_blocks.length
    ) {
      const locales =
        localeByQuestion.get(translation.question_id) ?? new Set();
      locales.add(translation.locale_code);
      localeByQuestion.set(translation.question_id, locales);
    }
  });

  const enrichedQuestions = questions.map((question) => {
    const paper = papers.get(question.paper_id);
    const subject = paper ? subjects.get(paper.subject_id) : null;
    return {
      ...question,
      paper: paper
        ? {
            ...paper,
            subject,
          }
        : null,
      locales: [...(localeByQuestion.get(question.id) ?? [])],
    };
  });
  return {
    questions: enrichedQuestions,
    totalCount: count ?? 0,
    totalPages: Math.ceil((count ?? 0) / pageLength),
  };
}

export async function getAdminQuestion(
  questionId: string,
  includeAnswer = true,
) {
  const supabase = await createRequestAdminClient();
  const { data: question, error } = await supabase
    .from("questions")
    .select(
      "id, paper_id, parent_question_id, slug, question_number, display_order, kind, marks, difficulty, workflow_status, is_published, approved_by, approved_at, published_by, published_at",
    )
    .eq("id", questionId)
    .maybeSingle();
  if (error) {
    throw new Error("Could not load the requested question.", { cause: error });
  }
  if (!question) {
    return null;
  }

  const [translations, options, answer, units] = await Promise.all([
    supabase
      .from("question_translations")
      .select("locale_code, short_title, content_blocks")
      .eq("question_id", questionId),
    supabase
      .from("question_options")
      .select("option_number, display_order")
      .eq("question_id", questionId)
      .order("display_order"),
    includeAnswer
      ? supabase
          .from("question_answers")
          .select("correct_option_number, answer_data")
          .eq("question_id", questionId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("question_units")
      .select("unit_id")
      .eq("question_id", questionId),
  ]);
  if (translations.error) {
    throw new Error("Could not load question translations.", {
      cause: translations.error,
    });
  }
  if (options.error) {
    throw new Error("Could not load question options.", {
      cause: options.error,
    });
  }
  if (answer.error) {
    throw new Error("Could not load the question answer.", {
      cause: answer.error,
    });
  }
  if (units.error) {
    throw new Error("Could not load question syllabus links.", {
      cause: units.error,
    });
  }

  const optionTranslations =
    options.data.length > 0
      ? await supabase
          .from("question_option_translations")
          .select("option_number, locale_code, content_blocks")
          .eq("question_id", questionId)
      : { data: [], error: null };
  if (optionTranslations.error) {
    throw new Error("Could not load translated question options.", {
      cause: optionTranslations.error,
    });
  }

  const answerTranslations =
    includeAnswer && answer.data
      ? await supabase
          .from("question_answer_translations")
          .select("locale_code, solution_blocks, marking_scheme_blocks")
          .eq("question_id", questionId)
      : { data: [], error: null };
  if (answerTranslations.error) {
    throw new Error("Could not load translated question solutions.", {
      cause: answerTranslations.error,
    });
  }

  return {
    question,
    translations: translations.data,
    options: options.data,
    optionTranslations: optionTranslations.data,
    answer: answer.data,
    answerTranslations: answerTranslations.data,
    unitIds: units.data.map((unit) => unit.unit_id),
  };
}

export async function getAdminSyllabusData() {
  const supabase = await createRequestAdminClient();
  const [versions, units, subjects] = await Promise.all([
    supabase
      .from("syllabus_versions")
      .select("id, subject_id, version_label, is_active")
      .order("created_at", { ascending: false }),
    supabase
      .from("syllabus_units")
      .select(
        "id, syllabus_version_id, parent_unit_id, slug, unit_code, sort_order, is_published",
      )
      .order("sort_order"),
    getAdminSubjects(),
  ]);
  if (versions.error) {
    throw new Error("Could not load syllabus versions.", {
      cause: versions.error,
    });
  }
  if (units.error) {
    throw new Error("Could not load syllabus units.", { cause: units.error });
  }
  const unitRows = units.data;
  const unitIds = unitRows.map((unit) => unit.id);
  const translations =
    unitIds.length > 0
      ? await supabase
          .from("syllabus_unit_translations")
          .select("unit_id, locale_code, title, description")
          .in("unit_id", unitIds)
      : { data: [], error: null };
  if (translations.error) {
    throw new Error("Could not load syllabus translations.", {
      cause: translations.error,
    });
  }

  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const enrichedVersions = versions.data.map((version) => ({
    ...version,
    subject: subjectById.get(version.subject_id) ?? null,
  }));
  const versionById = new Map(
    enrichedVersions.map((version) => [version.id, version]),
  );
  const translationsByUnit = new Map(
    translations.data.map((translation) => [
      `${translation.unit_id}:${translation.locale_code}`,
      translation,
    ]),
  );

  return {
    subjects,
    versions: enrichedVersions,
    units: unitRows.map((unit) => ({
      ...unit,
      version: versionById.get(unit.syllabus_version_id) ?? null,
      translations: {
        en: translationsByUnit.get(`${unit.id}:en`) ?? null,
        ta: translationsByUnit.get(`${unit.id}:ta`) ?? null,
      },
    })),
  };
}

export async function getAdminAuditLog() {
  const supabase = await createRequestAdminClient();
  const { data, error } = await supabase
    .from("admin_audit_log")
    .select("id, actor_id, action, entity_type, entity_id, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    throw new Error("Could not load the administrator audit log.", {
      cause: error,
    });
  }
  return data;
}

export async function getSourceRows(paperId: string) {
  const supabase = await createRequestAdminClient();
  const { data, error } = await supabase
    .from("paper_sources")
    .select(
      "id, paper_id, source_name, file_name, storage_path, authorization_note, created_at",
    )
    .eq("paper_id", paperId)
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error("Could not load private source records.", { cause: error });
  }
  return data;
}

export async function createSourceDownloadUrl(storagePath: string) {
  const supabase = await createSupabaseAuthServerClient();
  const { data, error } = await supabase.storage
    .from("question-sources")
    .createSignedUrl(storagePath, 60, { download: true });
  if (error) {
    throw new Error("Could not create a temporary source-document link.", {
      cause: error,
    });
  }
  return data.signedUrl;
}

export async function getSubjectAndPapers() {
  const [subjects, papers] = await Promise.all([
    getAdminSubjects(),
    getAdminPaperList(),
  ]);
  return { subjects, papers };
}

export type { AdminRole, PaperRow };
