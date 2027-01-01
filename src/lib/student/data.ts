import "server-only";

import { z } from "zod";
import { subjectSlugs, type SubjectSlug } from "@/lib/catalog/subjects";
import type { Locale } from "@/lib/i18n/config";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

const progressSchema = z
  .object({
    attempts: z.number().int().nonnegative(),
    correct: z.number().int().nonnegative(),
    incorrect: z.number().int().nonnegative(),
    completedExams: z.number().int().nonnegative(),
    bookmarkCount: z.number().int().nonnegative(),
    recent: z.array(
      z
        .object({
          id: z.uuid(),
          question_id: z.uuid(),
          slug: z.string(),
          question_number: z.string(),
          kind: z.enum(["mcq", "structured", "essay"]),
          is_correct: z.boolean().nullable(),
          completed_at: z.iso.datetime(),
          exam_year: z.number().int(),
          paper_number: z.number().int(),
          subject_slug: z.enum(subjectSlugs),
          subject_name: z.string(),
          short_title: z.string().nullable(),
        })
        .strict(),
    ),
    bySubject: z.array(
      z
        .object({
          slug: z.enum(subjectSlugs),
          name: z.string(),
          attempts: z.number().int(),
          correct: z.number().int(),
          incorrect: z.number().int(),
        })
        .strict(),
    ),
    byTopic: z.array(
      z
        .object({
          id: z.uuid(),
          slug: z.string(),
          title: z.string(),
          subject_slug: z.enum(subjectSlugs),
          attempts: z.number().int(),
          correct: z.number().int(),
          incorrect: z.number().int(),
        })
        .strict(),
    ),
    recentExams: z.array(
      z
        .object({
          id: z.uuid(),
          paper_id: z.uuid(),
          started_at: z.iso.datetime(),
          submitted_at: z.iso.datetime(),
          objective_earned_marks: z.number().nullable(),
          objective_available_marks: z.number().nullable(),
          manual_question_count: z.number().int(),
          exam_year: z.number().int(),
          paper_number: z.number().int(),
          subject_slug: z.enum(subjectSlugs),
          subject_name: z.string(),
        })
        .strict(),
    ),
    activeExams: z.array(
      z
        .object({
          id: z.uuid(),
          paper_id: z.uuid(),
          locale_code: z.enum(["en", "ta"]),
          started_at: z.iso.datetime(),
          deadline_at: z.iso.datetime(),
          exam_year: z.number().int(),
          paper_number: z.number().int(),
          subject_slug: z.enum(subjectSlugs),
          subject_name: z.string(),
        })
        .strict(),
    ),
  })
  .strict();

export type StudentProgress = z.infer<typeof progressSchema>;

export async function getStudentDashboardData(locale: Locale) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;

  const [profileResult, summaryResult, subjectsResult] = await Promise.all([
    supabase
      .from("student_profiles")
      .select("user_id, display_name, preferred_locale, preferred_subject_id")
      .eq("user_id", authData.user.id)
      .maybeSingle(),
    supabase.rpc("get_student_learning_summary", { p_locale: locale }),
    supabase
      .from("subjects")
      .select("id, slug")
      .eq("is_active", true)
      .order("sort_order"),
  ]);

  if (profileResult.error) {
    throw new Error("Could not load the student profile.", {
      cause: profileResult.error,
    });
  }
  if (summaryResult.error) {
    throw new Error("Could not load student learning progress.", {
      cause: summaryResult.error,
    });
  }
  if (subjectsResult.error) {
    throw new Error("Could not load student subject choices.", {
      cause: subjectsResult.error,
    });
  }

  const parsedProgress = progressSchema.safeParse(summaryResult.data);
  if (!parsedProgress.success) {
    throw new Error("Student progress data has an invalid format.", {
      cause: parsedProgress.error,
    });
  }

  const subjects = subjectsResult.data.filter((subject) =>
    subjectSlugs.some((slug) => slug === subject.slug),
  );
  const { data: translations, error: translationsError } = subjects.length
    ? await supabase
        .from("subject_translations")
        .select("subject_id, name")
        .eq("locale_code", locale)
        .in(
          "subject_id",
          subjects.map((subject) => subject.id),
        )
    : { data: [], error: null };
  if (translationsError) {
    throw new Error("Could not load translated student subjects.", {
      cause: translationsError,
    });
  }

  const nameBySubjectId = new Map(
    translations.map((translation) => [
      translation.subject_id,
      translation.name,
    ]),
  );
  const slugBySubjectId = new Map<string, SubjectSlug>(
    subjects.flatMap((subject) => {
      const slug = subjectSlugs.find((candidate) => candidate === subject.slug);
      return slug ? [[subject.id, slug]] : [];
    }),
  );

  return {
    profile: profileResult.data,
    email: authData.user.email ?? "",
    progress: parsedProgress.data,
    subjects: subjects.flatMap((subject) => {
      const name = nameBySubjectId.get(subject.id);
      const slug = slugBySubjectId.get(subject.id);
      return name && slug ? [{ id: subject.id, slug, name }] : [];
    }),
  };
}

export async function getStudentCollectionQuestions(locale: Locale) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;

  const { data: collections, error: collectionError } = await supabase
    .from("student_collections")
    .select("id, name, created_at")
    .eq("user_id", authData.user.id)
    .order("created_at", { ascending: false });
  if (collectionError) {
    throw new Error("Could not load student collections.", {
      cause: collectionError,
    });
  }
  if (!collections.length) return { collections: [] };

  const { data: links, error: linksError } = await supabase
    .from("student_collection_questions")
    .select("collection_id, question_id")
    .eq("user_id", authData.user.id)
    .in(
      "collection_id",
      collections.map((collection) => collection.id),
    );
  if (linksError) {
    throw new Error("Could not load saved collection questions.", {
      cause: linksError,
    });
  }
  const questionIds = [...new Set(links.map((link) => link.question_id))];
  if (!questionIds.length) {
    return {
      collections: collections.map((collection) => ({
        ...collection,
        questions: [],
      })),
    };
  }

  const { data: questions, error: questionsError } = await supabase
    .from("questions")
    .select("id, paper_id, slug, question_number")
    .eq("is_published", true)
    .in("id", questionIds);
  if (questionsError) {
    throw new Error("Could not load saved question details.", {
      cause: questionsError,
    });
  }
  const paperIds = [...new Set(questions.map((question) => question.paper_id))];
  const { data: papers, error: papersError } = paperIds.length
    ? await supabase
        .from("papers")
        .select("id, subject_id, exam_year, paper_number")
        .eq("is_published", true)
        .in("id", paperIds)
    : { data: [], error: null };
  if (papersError) {
    throw new Error("Could not load saved question papers.", {
      cause: papersError,
    });
  }
  const subjectIds = [...new Set(papers.map((paper) => paper.subject_id))];
  const { data: subjectRows, error: subjectError } = subjectIds.length
    ? await supabase
        .from("subjects")
        .select("id, slug")
        .eq("is_active", true)
        .in("id", subjectIds)
    : { data: [], error: null };
  if (subjectError) {
    throw new Error("Could not load saved question subjects.", {
      cause: subjectError,
    });
  }
  const { data: questionTranslations, error: questionTranslationError } =
    questions.length
      ? await supabase
          .from("question_translations")
          .select("question_id, short_title")
          .eq("locale_code", locale)
          .in(
            "question_id",
            questions.map((question) => question.id),
          )
      : { data: [], error: null };
  if (questionTranslationError) {
    throw new Error("Could not load saved question translations.", {
      cause: questionTranslationError,
    });
  }

  const paperById = new Map(papers.map((paper) => [paper.id, paper]));
  const subjectById = new Map(
    subjectRows.map((subject) => [subject.id, subject.slug]),
  );
  const titleByQuestionId = new Map(
    questionTranslations.map((translation) => [
      translation.question_id,
      translation.short_title,
    ]),
  );
  const questionById = new Map(
    questions.flatMap((question) => {
      const paper = paperById.get(question.paper_id);
      const slug = paper ? subjectById.get(paper.subject_id) : undefined;
      const subjectSlug = slug
        ? subjectSlugs.find((candidate) => candidate === slug)
        : undefined;
      if (!paper || !subjectSlug) return [];
      return [
        [
          question.id,
          {
            id: question.id,
            title:
              titleByQuestionId.get(question.id) ??
              `Question ${question.question_number}`,
            href: `/${locale}/${subjectSlug}/${paper.exam_year}/paper-${paper.paper_number}/${question.slug}`,
          },
        ] as const,
      ];
    }),
  );

  return {
    collections: collections.map((collection) => ({
      ...collection,
      questions: links.flatMap((link) => {
        const question = questionById.get(link.question_id);
        return link.collection_id === collection.id && question
          ? [question]
          : [];
      }),
    })),
  };
}

export async function getStudentBookmarks(locale: Locale) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return null;

  const { data: bookmarks, error } = await supabase
    .from("student_question_bookmarks")
    .select("question_id, created_at")
    .eq("user_id", authData.user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    throw new Error("Could not load bookmarked questions.", { cause: error });
  }
  const questionIds = bookmarks.map((bookmark) => bookmark.question_id);
  if (!questionIds.length) return [];

  const { data: questions, error: questionsError } = await supabase
    .from("questions")
    .select("id, paper_id, slug, question_number")
    .eq("is_published", true)
    .in("id", questionIds);
  if (questionsError) {
    throw new Error("Could not load bookmarked question details.", {
      cause: questionsError,
    });
  }
  const paperIds = [...new Set(questions.map((question) => question.paper_id))];
  const { data: papers, error: papersError } = paperIds.length
    ? await supabase
        .from("papers")
        .select("id, subject_id, exam_year, paper_number")
        .eq("is_published", true)
        .in("id", paperIds)
    : { data: [], error: null };
  if (papersError) {
    throw new Error("Could not load bookmarked paper details.", {
      cause: papersError,
    });
  }
  const subjectIds = [...new Set(papers.map((paper) => paper.subject_id))];
  const { data: subjects, error: subjectsError } = subjectIds.length
    ? await supabase
        .from("subjects")
        .select("id, slug")
        .eq("is_active", true)
        .in("id", subjectIds)
    : { data: [], error: null };
  if (subjectsError) {
    throw new Error("Could not load bookmarked question subjects.", {
      cause: subjectsError,
    });
  }
  const { data: translations, error: translationsError } = questions.length
    ? await supabase
        .from("question_translations")
        .select("question_id, short_title")
        .eq("locale_code", locale)
        .in(
          "question_id",
          questions.map((question) => question.id),
        )
    : { data: [], error: null };
  if (translationsError) {
    throw new Error("Could not load bookmarked question translations.", {
      cause: translationsError,
    });
  }

  const paperById = new Map(papers.map((paper) => [paper.id, paper]));
  const subjectById = new Map(
    subjects.map((subject) => [subject.id, subject.slug]),
  );
  const translationByQuestion = new Map(
    translations.map((translation) => [
      translation.question_id,
      translation.short_title,
    ]),
  );
  const questionById = new Map(
    questions.flatMap((question) => {
      const paper = paperById.get(question.paper_id);
      const subject = paper ? subjectById.get(paper.subject_id) : undefined;
      const subjectSlug = subject
        ? subjectSlugs.find((candidate) => candidate === subject)
        : undefined;
      if (!paper || !subjectSlug) return [];
      return [
        [
          question.id,
          {
            id: question.id,
            title:
              translationByQuestion.get(question.id) ??
              `Question ${question.question_number}`,
            href: `/${locale}/${subjectSlug}/${paper.exam_year}/paper-${paper.paper_number}/${question.slug}`,
          },
        ] as const,
      ];
    }),
  );
  return bookmarks.flatMap((bookmark) => {
    const question = questionById.get(bookmark.question_id);
    return question ? [question] : [];
  });
}
