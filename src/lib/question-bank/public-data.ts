import "server-only";

import type { Subject, SubjectSlug } from "@/lib/catalog/subjects";
import { getSubjects, subjectSlugs } from "@/lib/catalog/subjects";
import type { Locale } from "@/lib/i18n/config";
import { parseContentBlocks } from "./content";
import type {
  PaperSummary,
  PublicPaperPage,
  PublicQuestionPage,
  PublicUnitPage,
  QuestionListItem,
  QuestionOption,
  RelatedQuestion,
  SyllabusUnit,
  UnitQuestion,
} from "./types";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const firstExamYear = 2016;
const lastExamYear = 2026;

function throwDatabaseError(message: string, cause: unknown): never {
  throw new Error(message, { cause });
}

function getClient() {
  return getSupabaseEnv() ? createSupabaseServerClient() : null;
}

async function getSubjectRecord(slug: SubjectSlug) {
  const client = getClient();
  if (!client) {
    return null;
  }

  const { data, error } = await client
    .from("subjects")
    .select("id")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throwDatabaseError("Could not load the subject from Supabase.", error);
  }

  return data;
}

async function getPaperSummaries(
  subject: Subject,
  locale: Locale,
): Promise<PaperSummary[]> {
  const client = getClient();
  if (!client) {
    return [];
  }

  const subjectRecord = await getSubjectRecord(subject.slug);
  if (!subjectRecord) {
    return [];
  }

  const { data: paperRows, error: papersError } = await client
    .from("papers")
    .select("id, exam_year, paper_number, paper_format")
    .eq("subject_id", subjectRecord.id)
    .eq("is_published", true)
    .gte("exam_year", firstExamYear)
    .lte("exam_year", lastExamYear)
    .order("exam_year", { ascending: false })
    .order("paper_number", { ascending: true });

  if (papersError) {
    throwDatabaseError(
      "Could not load published papers from Supabase.",
      papersError,
    );
  }

  if (!paperRows.length) {
    return [];
  }

  const { data: questionRows, error: questionsError } = await client
    .from("questions")
    .select("id, paper_id")
    .eq("is_published", true)
    .in(
      "paper_id",
      paperRows.map((paper) => paper.id),
    );

  if (questionsError) {
    throwDatabaseError(
      "Could not load published question counts from Supabase.",
      questionsError,
    );
  }

  const questionIds = questionRows.map((question) => question.id);
  const translatedQuestionIds = new Set<string>();

  if (questionIds.length) {
    const { data: translationRows, error: translationsError } = await client
      .from("question_translations")
      .select("question_id")
      .eq("locale_code", locale)
      .in("question_id", questionIds);

    if (translationsError) {
      throwDatabaseError(
        "Could not load question-language availability from Supabase.",
        translationsError,
      );
    }

    translationRows.forEach((row) =>
      translatedQuestionIds.add(row.question_id),
    );
  }

  const questionCountByPaper = new Map<string, number>();
  const translatedCountByPaper = new Map<string, number>();

  questionRows.forEach((question) => {
    questionCountByPaper.set(
      question.paper_id,
      (questionCountByPaper.get(question.paper_id) ?? 0) + 1,
    );
    if (translatedQuestionIds.has(question.id)) {
      translatedCountByPaper.set(
        question.paper_id,
        (translatedCountByPaper.get(question.paper_id) ?? 0) + 1,
      );
    }
  });

  return paperRows.map((paper) => ({
    id: paper.id,
    subjectSlug: subject.slug,
    subjectName: subject.name,
    examYear: paper.exam_year,
    paperNumber: paper.paper_number,
    format: paper.paper_format,
    questionCount: questionCountByPaper.get(paper.id) ?? 0,
    translatedQuestionCount: translatedCountByPaper.get(paper.id) ?? 0,
  }));
}

async function getUnitsForSubject(
  subject: Subject,
  locale: Locale,
): Promise<SyllabusUnit[]> {
  const client = getClient();
  if (!client) {
    return [];
  }

  const subjectRecord = await getSubjectRecord(subject.slug);
  if (!subjectRecord) {
    return [];
  }

  const { data: versions, error: versionsError } = await client
    .from("syllabus_versions")
    .select("id")
    .eq("subject_id", subjectRecord.id)
    .eq("is_active", true);

  if (versionsError) {
    throwDatabaseError(
      "Could not load active syllabus versions.",
      versionsError,
    );
  }

  if (!versions.length) {
    return [];
  }

  const { data: unitRows, error: unitsError } = await client
    .from("syllabus_units")
    .select("id, parent_unit_id, slug, unit_code, sort_order")
    .eq("is_published", true)
    .in(
      "syllabus_version_id",
      versions.map((version) => version.id),
    )
    .order("sort_order");

  if (unitsError) {
    throwDatabaseError("Could not load published syllabus units.", unitsError);
  }

  if (!unitRows.length) {
    return [];
  }

  const unitIds = unitRows.map((unit) => unit.id);
  const { data: translations, error: translationsError } = await client
    .from("syllabus_unit_translations")
    .select("unit_id, title, description")
    .eq("locale_code", locale)
    .in("unit_id", unitIds);

  if (translationsError) {
    throwDatabaseError(
      "Could not load syllabus unit translations.",
      translationsError,
    );
  }

  const translationsByUnitId = new Map(
    translations.map((translation) => [translation.unit_id, translation]),
  );
  const { data: unitQuestionRows, error: linksError } = await client
    .from("question_units")
    .select("unit_id, question_id")
    .in("unit_id", unitIds);

  if (linksError) {
    throwDatabaseError("Could not load syllabus question links.", linksError);
  }

  const linkedQuestionIds = [
    ...new Set(unitQuestionRows.map((row) => row.question_id)),
  ];
  const translatedQuestionIds = new Set<string>();

  if (linkedQuestionIds.length) {
    const { data: questionRows, error: questionError } = await client
      .from("questions")
      .select("id")
      .eq("is_published", true)
      .in("id", linkedQuestionIds);

    if (questionError) {
      throwDatabaseError(
        "Could not load syllabus question availability.",
        questionError,
      );
    }

    if (questionRows.length) {
      const { data: questionTranslations, error: questionTranslationsError } =
        await client
          .from("question_translations")
          .select("question_id")
          .eq("locale_code", locale)
          .in(
            "question_id",
            questionRows.map((row) => row.id),
          );

      if (questionTranslationsError) {
        throwDatabaseError(
          "Could not load translated syllabus questions.",
          questionTranslationsError,
        );
      }

      questionTranslations.forEach((row) =>
        translatedQuestionIds.add(row.question_id),
      );
    }
  }

  const questionCountByUnit = new Map<string, number>();
  unitQuestionRows.forEach((link) => {
    if (translatedQuestionIds.has(link.question_id)) {
      questionCountByUnit.set(
        link.unit_id,
        (questionCountByUnit.get(link.unit_id) ?? 0) + 1,
      );
    }
  });

  return unitRows.flatMap((unit) => {
    const translation = translationsByUnitId.get(unit.id);
    if (!translation) {
      return [];
    }

    return [
      {
        id: unit.id,
        slug: unit.slug,
        code: unit.unit_code,
        title: translation.title,
        description: translation.description,
        parentUnitId: unit.parent_unit_id,
        questionCount: questionCountByUnit.get(unit.id) ?? 0,
        sortOrder: unit.sort_order,
      },
    ];
  });
}

export async function getSubjectPublicData(
  subjectSlug: SubjectSlug,
  locale: Locale,
) {
  const subjects = await getSubjects(locale);
  const subject = subjects.find((entry) => entry.slug === subjectSlug);
  if (!subject) {
    return null;
  }

  const [papers, units] = await Promise.all([
    getPaperSummaries(subject, locale),
    getUnitsForSubject(subject, locale),
  ]);

  return { subject, papers, units };
}

export async function getHomePublicData(locale: Locale) {
  const subjects = await getSubjects(locale);
  const subjectData = await Promise.all(
    subjects.map(async (subject) => ({
      subject,
      papers: await getPaperSummaries(subject, locale),
      units: await getUnitsForSubject(subject, locale),
    })),
  );

  return {
    subjects,
    papers: subjectData
      .flatMap(({ papers }) => papers)
      .sort(
        (first, second) =>
          second.examYear - first.examYear ||
          first.paperNumber - second.paperNumber,
      )
      .slice(0, 6),
    units: subjectData
      .flatMap(({ subject, units }) =>
        units.map((unit) => ({ ...unit, subjectSlug: subject.slug })),
      )
      .slice(0, 6),
  };
}

export async function getPublishedPaperPage(
  subjectSlug: SubjectSlug,
  examYear: number,
  paperNumber: number,
  locale: Locale,
): Promise<PublicPaperPage | null> {
  if (
    !Number.isInteger(examYear) ||
    examYear < firstExamYear ||
    examYear > lastExamYear ||
    ![1, 2].includes(paperNumber)
  ) {
    return null;
  }

  const client = getClient();
  if (!client) {
    return null;
  }

  const subjectRecord = await getSubjectRecord(subjectSlug);
  if (!subjectRecord) {
    return null;
  }

  const [subjectRows, paperResult] = await Promise.all([
    getSubjects(locale),
    client
      .from("papers")
      .select("id, exam_year, paper_number, paper_format")
      .eq("subject_id", subjectRecord.id)
      .eq("exam_year", examYear)
      .eq("paper_number", paperNumber)
      .eq("is_published", true)
      .maybeSingle(),
  ]);

  if (paperResult.error) {
    throwDatabaseError(
      "Could not load the requested paper.",
      paperResult.error,
    );
  }

  if (!paperResult.data) {
    return null;
  }

  const subject = subjectRows.find((entry) => entry.slug === subjectSlug);
  if (!subject) {
    return null;
  }

  const { data: questionRows, error: questionsError } = await client
    .from("questions")
    .select(
      "id, slug, question_number, display_order, parent_question_id, kind, marks",
    )
    .eq("paper_id", paperResult.data.id)
    .eq("is_published", true)
    .order("display_order");

  if (questionsError) {
    throwDatabaseError(
      "Could not load questions for this paper.",
      questionsError,
    );
  }

  const translations = questionRows.length
    ? await client
        .from("question_translations")
        .select("question_id, short_title, content_blocks")
        .eq("locale_code", locale)
        .in(
          "question_id",
          questionRows.map((question) => question.id),
        )
    : { data: [], error: null };

  if (translations.error) {
    throwDatabaseError(
      "Could not load translated questions for this paper.",
      translations.error,
    );
  }

  const translationByQuestionId = new Map(
    translations.data.map((translation) => [
      translation.question_id,
      translation,
    ]),
  );

  const questions: QuestionListItem[] = questionRows.map((question) => {
    const translation = translationByQuestionId.get(question.id);

    return {
      id: question.id,
      slug: question.slug,
      questionNumber: question.question_number,
      displayOrder: question.display_order,
      parentQuestionId: question.parent_question_id,
      kind: question.kind,
      marks: question.marks,
      title: translation?.short_title ?? null,
      available: Boolean(translation),
      contentBlocks: translation?.content_blocks ?? null,
    };
  });

  const { data: translatedQuestionRows, error: translatedCountError } =
    questionRows.length
      ? await client
          .from("question_translations")
          .select("question_id")
          .eq("locale_code", locale)
          .in(
            "question_id",
            questionRows.map((question) => question.id),
          )
      : { data: [], error: null };

  if (translatedCountError) {
    throwDatabaseError(
      "Could not count translated questions for this paper.",
      translatedCountError,
    );
  }

  return {
    paper: {
      id: paperResult.data.id,
      subjectSlug,
      subjectName: subject.name,
      examYear: paperResult.data.exam_year,
      paperNumber: paperResult.data.paper_number,
      format: paperResult.data.paper_format,
      questionCount: questionRows.length,
      translatedQuestionCount: translatedQuestionRows.length,
    },
    questions,
  };
}

async function getQuestionOptions(
  questionId: string,
  locale: Locale,
): Promise<QuestionOption[]> {
  const client = getClient();
  if (!client) {
    return [];
  }

  const { data: optionRows, error: optionsError } = await client
    .from("question_options")
    .select("option_number, display_order")
    .eq("question_id", questionId)
    .order("display_order");

  if (optionsError) {
    throwDatabaseError("Could not load question options.", optionsError);
  }

  if (!optionRows.length) {
    return [];
  }

  const { data: translations, error: translationsError } = await client
    .from("question_option_translations")
    .select("option_number, content_blocks")
    .eq("question_id", questionId)
    .eq("locale_code", locale)
    .in(
      "option_number",
      optionRows.map((option) => option.option_number),
    );

  if (translationsError) {
    throwDatabaseError(
      "Could not load translated question options.",
      translationsError,
    );
  }

  const translationByNumber = new Map(
    translations.map((translation) => [
      translation.option_number,
      translation.content_blocks,
    ]),
  );
  const getPublicImageUrl = (path: string) =>
    client.storage.from("question-media").getPublicUrl(path).data.publicUrl;

  return optionRows.flatMap((option) => {
    const content = translationByNumber.get(option.option_number);
    if (!content) {
      return [];
    }
    return [
      {
        optionNumber: option.option_number,
        contentBlocks: parseContentBlocks(content, getPublicImageUrl),
      },
    ];
  });
}

async function getQuestionUnits(questionId: string, locale: Locale) {
  const client = getClient();
  if (!client) {
    return [];
  }

  const { data: links, error: linksError } = await client
    .from("question_units")
    .select("unit_id")
    .eq("question_id", questionId);

  if (linksError) {
    throwDatabaseError(
      "Could not load the question's syllabus units.",
      linksError,
    );
  }

  if (!links.length) {
    return [];
  }

  const { data: units, error: unitsError } = await client
    .from("syllabus_units")
    .select("id, slug")
    .in(
      "id",
      links.map((link) => link.unit_id),
    );

  if (unitsError) {
    throwDatabaseError("Could not load related syllabus units.", unitsError);
  }

  if (!units.length) {
    return [];
  }

  const { data: translations, error: translationsError } = await client
    .from("syllabus_unit_translations")
    .select("unit_id, title")
    .eq("locale_code", locale)
    .in(
      "unit_id",
      units.map((unit) => unit.id),
    );

  if (translationsError) {
    throwDatabaseError(
      "Could not load related unit translations.",
      translationsError,
    );
  }

  const titleById = new Map(
    translations.map((translation) => [translation.unit_id, translation.title]),
  );

  return units.flatMap((unit) => {
    const title = titleById.get(unit.id);
    return title ? [{ slug: unit.slug, title }] : [];
  });
}

async function getRelatedQuestions(
  questionId: string,
  subjectSlug: SubjectSlug,
  locale: Locale,
): Promise<RelatedQuestion[]> {
  const client = getClient();
  if (!client) {
    return [];
  }

  const { data: unitLinks, error: unitsError } = await client
    .from("question_units")
    .select("unit_id")
    .eq("question_id", questionId);

  if (unitsError) {
    throwDatabaseError("Could not load related-question units.", unitsError);
  }

  if (!unitLinks.length) {
    return [];
  }

  const { data: relatedLinks, error: relatedLinksError } = await client
    .from("question_units")
    .select("question_id")
    .in(
      "unit_id",
      unitLinks.map((link) => link.unit_id),
    )
    .neq("question_id", questionId)
    .limit(12);

  if (relatedLinksError) {
    throwDatabaseError("Could not load related questions.", relatedLinksError);
  }

  const relatedIds = [...new Set(relatedLinks.map((link) => link.question_id))];
  if (!relatedIds.length) {
    return [];
  }

  const { data: rows, error: questionsError } = await client
    .from("questions")
    .select("id, paper_id, slug, question_number")
    .eq("is_published", true)
    .in("id", relatedIds);

  if (questionsError) {
    throwDatabaseError(
      "Could not load related question details.",
      questionsError,
    );
  }
  if (!rows.length) {
    return [];
  }

  const { data: translations, error: translationsError } = await client
    .from("question_translations")
    .select("question_id, short_title")
    .eq("locale_code", locale)
    .in(
      "question_id",
      rows.map((row) => row.id),
    );

  if (translationsError) {
    throwDatabaseError(
      "Could not load related question translations.",
      translationsError,
    );
  }

  const questionIdsByPaperId = [...new Set(rows.map((row) => row.paper_id))];
  if (!questionIdsByPaperId.length) {
    return [];
  }
  const { data: papers, error: papersError } = await client
    .from("papers")
    .select("id, subject_id, exam_year, paper_number")
    .eq("is_published", true)
    .in("id", questionIdsByPaperId);

  if (papersError) {
    throwDatabaseError("Could not load related paper details.", papersError);
  }
  if (!papers.length) {
    return [];
  }

  const subjectIds = [...new Set(papers.map((paper) => paper.subject_id))];
  if (!subjectIds.length) {
    return [];
  }
  const { data: subjects, error: subjectsError } = await client
    .from("subjects")
    .select("id, slug")
    .eq("is_active", true)
    .in("id", subjectIds);

  if (subjectsError) {
    throwDatabaseError(
      "Could not load related question subjects.",
      subjectsError,
    );
  }

  const translationByQuestionId = new Map(
    translations.map((translation) => [
      translation.question_id,
      translation.short_title,
    ]),
  );
  const paperById = new Map(papers.map((paper) => [paper.id, paper]));
  const subjectSlugById = new Map(
    subjects.map((subject) => [subject.id, subject.slug]),
  );

  return rows
    .flatMap((row) => {
      const translation = translationByQuestionId.get(row.id);
      const paper = paperById.get(row.paper_id);
      const relatedSubjectSlug = paper
        ? subjectSlugById.get(paper.subject_id)
        : null;
      const validSubjectSlug = relatedSubjectSlug
        ? subjectSlugs.find((slug) => slug === relatedSubjectSlug)
        : undefined;
      if (!translation || !paper || !validSubjectSlug) {
        return [];
      }

      return [
        {
          id: row.id,
          slug: row.slug,
          questionNumber: row.question_number,
          title: translation,
          subjectSlug: validSubjectSlug,
          examYear: paper.exam_year,
          paperNumber: paper.paper_number,
        },
      ];
    })
    .filter((question) => question.subjectSlug === subjectSlug);
}

export async function getPublicQuestionPage(
  subjectSlug: SubjectSlug,
  examYear: number,
  paperNumber: number,
  questionSlug: string,
  locale: Locale,
): Promise<PublicQuestionPage | null> {
  const paperPage = await getPublishedPaperPage(
    subjectSlug,
    examYear,
    paperNumber,
    locale,
  );
  if (!paperPage) {
    return null;
  }

  const questionIndex = paperPage.questions.findIndex(
    (question) => question.slug === questionSlug,
  );
  if (questionIndex < 0) {
    return null;
  }

  const question = paperPage.questions[questionIndex];
  const client = getClient();
  if (!client) {
    return null;
  }

  const getPublicImageUrl = (path: string) =>
    client.storage.from("question-media").getPublicUrl(path).data.publicUrl;
  const contentBlocks = question.contentBlocks
    ? parseContentBlocks(question.contentBlocks, getPublicImageUrl)
    : [];
  const [options, units, relatedQuestions] = await Promise.all([
    question.kind === "mcq"
      ? getQuestionOptions(question.id, locale)
      : Promise.resolve([]),
    getQuestionUnits(question.id, locale),
    getRelatedQuestions(question.id, subjectSlug, locale),
  ]);

  const availableQuestions = paperPage.questions.filter(
    (entry) => entry.available,
  );
  const currentAvailableIndex = availableQuestions.findIndex(
    (entry) => entry.id === question.id,
  );

  return {
    ...paperPage,
    question,
    contentBlocks,
    options,
    parentQuestion: question.parentQuestionId
      ? (paperPage.questions.find(
          (entry) => entry.id === question.parentQuestionId,
        ) ?? null)
      : null,
    subquestions: paperPage.questions.filter(
      (entry) => entry.parentQuestionId === question.id && entry.available,
    ),
    previousQuestion:
      currentAvailableIndex > 0
        ? availableQuestions[currentAvailableIndex - 1]
        : null,
    nextQuestion:
      currentAvailableIndex >= 0 &&
      currentAvailableIndex < availableQuestions.length - 1
        ? availableQuestions[currentAvailableIndex + 1]
        : null,
    relatedQuestions,
    units,
  };
}

export async function getPublicUnitPage(
  subjectSlug: SubjectSlug,
  unitSlug: string,
  locale: Locale,
): Promise<PublicUnitPage | null> {
  const subjectData = await getSubjectPublicData(subjectSlug, locale);
  if (!subjectData) {
    return null;
  }
  const unit = subjectData.units.find((entry) => entry.slug === unitSlug);
  if (!unit) {
    return null;
  }

  const client = getClient();
  if (!client) {
    return null;
  }

  const { data: links, error: linksError } = await client
    .from("question_units")
    .select("question_id")
    .eq("unit_id", unit.id);

  if (linksError) {
    throwDatabaseError(
      "Could not load questions linked to this unit.",
      linksError,
    );
  }

  const linkedQuestionIds = [...new Set(links.map((link) => link.question_id))];
  if (!linkedQuestionIds.length) {
    return {
      subject: {
        slug: subjectData.subject.slug,
        name: subjectData.subject.name,
      },
      unit,
      questions: [],
    };
  }

  const { data: questions, error: questionsError } = await client
    .from("questions")
    .select("id, paper_id, slug, question_number, display_order")
    .eq("is_published", true)
    .in("id", linkedQuestionIds)
    .order("display_order");

  if (questionsError) {
    throwDatabaseError(
      "Could not load questions in this unit.",
      questionsError,
    );
  }

  const questionIds = questions.map((question) => question.id);
  if (!questionIds.length) {
    return {
      subject: {
        slug: subjectData.subject.slug,
        name: subjectData.subject.name,
      },
      unit,
      questions: [],
    };
  }

  const [translationsResult, papersResult] = await Promise.all([
    client
      .from("question_translations")
      .select("question_id, short_title")
      .eq("locale_code", locale)
      .in("question_id", questionIds),
    client
      .from("papers")
      .select("id, exam_year, paper_number")
      .eq("is_published", true)
      .in("id", [...new Set(questions.map((question) => question.paper_id))]),
  ]);

  if (translationsResult.error) {
    throwDatabaseError(
      "Could not load translated unit questions.",
      translationsResult.error,
    );
  }
  if (papersResult.error) {
    throwDatabaseError(
      "Could not load papers for unit questions.",
      papersResult.error,
    );
  }

  const translationByQuestionId = new Map(
    translationsResult.data.map((translation) => [
      translation.question_id,
      translation.short_title,
    ]),
  );
  const paperById = new Map(
    papersResult.data.map((paper) => [paper.id, paper]),
  );

  const unitQuestions: UnitQuestion[] = questions.flatMap((question) => {
    const paper = paperById.get(question.paper_id);
    if (!paper || !translationByQuestionId.has(question.id)) {
      return [];
    }

    return [
      {
        id: question.id,
        slug: question.slug,
        questionNumber: question.question_number,
        title: translationByQuestionId.get(question.id) ?? null,
        examYear: paper.exam_year,
        paperNumber: paper.paper_number,
      },
    ];
  });

  return {
    subject: {
      slug: subjectData.subject.slug,
      name: subjectData.subject.name,
    },
    unit,
    questions: unitQuestions,
  };
}
