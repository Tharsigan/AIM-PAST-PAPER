import "server-only";

import { z } from "zod";
import { subjectSlugs, type SubjectSlug } from "@/lib/catalog/subjects";
import type { Locale } from "@/lib/i18n/config";
import {
  inputContentBlockSchema,
  parseContentBlocks,
  type ContentBlock,
} from "./content";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

const searchResultSchema = z
  .object({
    id: z.uuid(),
    slug: z.string(),
    question_number: z.string(),
    display_order: z.number().int(),
    kind: z.enum(["mcq", "structured", "essay"]),
    marks: z.number().nullable(),
    difficulty: z.enum(["easy", "medium", "hard"]).nullable(),
    short_title: z.string().nullable(),
    content_blocks: z.array(inputContentBlockSchema),
    paper_id: z.uuid(),
    exam_year: z.number().int(),
    paper_number: z.number().int().min(1).max(2),
    subject_slug: z.enum(subjectSlugs),
    subject_name: z.string(),
    units: z.array(
      z
        .object({
          id: z.uuid(),
          slug: z.string(),
          title: z.string(),
        })
        .strict(),
    ),
  })
  .strict();

const searchResponseSchema = z
  .object({
    total: z.number().int().nonnegative(),
    results: z.array(searchResultSchema),
  })
  .strict();

export type SearchQuestion = {
  id: string;
  slug: string;
  questionNumber: string;
  kind: "mcq" | "structured" | "essay";
  marks: number | null;
  difficulty: "easy" | "medium" | "hard" | null;
  title: string | null;
  preview: string;
  paperId: string;
  examYear: number;
  paperNumber: number;
  subjectSlug: SubjectSlug;
  subjectName: string;
  units: Array<{ id: string; slug: string; title: string }>;
  href: string;
};

export type SearchFilters = {
  query?: string;
  subjectSlug?: SubjectSlug;
  examYear?: number;
  unitId?: string;
  kind?: "mcq" | "structured" | "essay";
  difficulty?: "easy" | "medium" | "hard";
  contentLocale: Locale;
  page: number;
};

export type SearchUnit = {
  id: string;
  slug: string;
  title: string;
  subjectSlug: SubjectSlug;
};

function getPreview(blocks: ContentBlock[]) {
  const text = blocks
    .map((block) => {
      if (block.type === "paragraph") return block.text;
      if (block.type === "math") return block.latex;
      return "";
    })
    .filter(Boolean)
    .join(" ");
  return text.length > 220 ? `${text.slice(0, 217).trimEnd()}…` : text;
}

export async function searchPublishedQuestions(
  filters: SearchFilters,
): Promise<{ total: number; results: SearchQuestion[] }> {
  if (!getSupabaseEnv()) {
    return { total: 0, results: [] };
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.rpc("search_published_questions", {
    p_query: filters.query || null,
    p_subject_slug: filters.subjectSlug ?? null,
    p_exam_year: filters.examYear ?? null,
    p_unit_id: filters.unitId ?? null,
    p_kind: filters.kind ?? null,
    p_locale: filters.contentLocale,
    p_difficulty: filters.difficulty ?? null,
    p_limit: 20,
    p_offset: (filters.page - 1) * 20,
  });
  if (error) {
    throw new Error("Could not search published questions.", { cause: error });
  }

  const parsed = searchResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error("Question search returned invalid data.", {
      cause: parsed.error,
    });
  }

  const getImageUrl = (path: string) =>
    supabase.storage.from("question-media").getPublicUrl(path).data.publicUrl;

  return {
    total: parsed.data.total,
    results: parsed.data.results.map((row) => {
      const blocks = parseContentBlocks(row.content_blocks, getImageUrl);
      return {
        id: row.id,
        slug: row.slug,
        questionNumber: row.question_number,
        kind: row.kind,
        marks: row.marks,
        difficulty: row.difficulty,
        title: row.short_title,
        preview: getPreview(blocks),
        paperId: row.paper_id,
        examYear: row.exam_year,
        paperNumber: row.paper_number,
        subjectSlug: row.subject_slug,
        subjectName: row.subject_name,
        units: row.units,
        href: `/${filters.contentLocale}/${row.subject_slug}/${row.exam_year}/paper-${row.paper_number}/${row.slug}`,
      };
    }),
  };
}

export async function getSearchUnits(locale: Locale): Promise<SearchUnit[]> {
  if (!getSupabaseEnv()) {
    return [];
  }

  const supabase = createSupabaseServerClient();
  const { data: subjects, error: subjectError } = await supabase
    .from("subjects")
    .select("id, slug")
    .eq("is_active", true);
  if (subjectError) {
    throw new Error("Could not load subjects for question search.", {
      cause: subjectError,
    });
  }
  const validSubjects = subjects.flatMap((subject) => {
    const slug = subjectSlugs.find((candidate) => candidate === subject.slug);
    return slug ? [{ ...subject, slug }] : [];
  });
  if (!validSubjects.length) return [];

  const { data: versions, error: versionError } = await supabase
    .from("syllabus_versions")
    .select("id, subject_id")
    .eq("is_active", true)
    .in(
      "subject_id",
      validSubjects.map((subject) => subject.id),
    );
  if (versionError) {
    throw new Error("Could not load active syllabus versions.", {
      cause: versionError,
    });
  }
  if (!versions.length) return [];

  const { data: units, error: unitsError } = await supabase
    .from("syllabus_units")
    .select("id, slug, syllabus_version_id, sort_order")
    .eq("is_published", true)
    .in(
      "syllabus_version_id",
      versions.map((version) => version.id),
    )
    .order("sort_order");
  if (unitsError) {
    throw new Error("Could not load published syllabus topics.", {
      cause: unitsError,
    });
  }
  if (!units.length) return [];

  const { data: translations, error: translationError } = await supabase
    .from("syllabus_unit_translations")
    .select("unit_id, title")
    .eq("locale_code", locale)
    .in(
      "unit_id",
      units.map((unit) => unit.id),
    );
  if (translationError) {
    throw new Error("Could not load translated syllabus topics.", {
      cause: translationError,
    });
  }

  const subjectSlugById = new Map<string, SubjectSlug>(
    validSubjects.map((subject) => [subject.id, subject.slug]),
  );
  const subjectByVersion = new Map(
    versions.map((version) => [
      version.id,
      subjectSlugById.get(version.subject_id),
    ]),
  );
  const titleByUnitId = new Map(
    translations.map((translation) => [translation.unit_id, translation.title]),
  );

  return units.flatMap((unit) => {
    const title = titleByUnitId.get(unit.id);
    const subjectSlug = subjectByVersion.get(unit.syllabus_version_id);
    return title && subjectSlug
      ? [{ id: unit.id, slug: unit.slug, title, subjectSlug }]
      : [];
  });
}
