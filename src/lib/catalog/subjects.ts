import type { Locale } from "../i18n/config";
import { getMessages } from "../i18n/messages";
import { getSupabaseEnv } from "../supabase/env";
import { createSupabaseServerClient } from "../supabase/server";
import { subjectSlugs, type SubjectSlug } from "./subject-slugs";

export { subjectSlugs } from "./subject-slugs";
export type { SubjectSlug } from "./subject-slugs";

export type Subject = {
  slug: SubjectSlug;
  name: string;
  description: string;
  sortOrder: number;
};

function isSubjectSlug(value: string): value is SubjectSlug {
  return subjectSlugs.some((slug) => slug === value);
}

function getStaticSubjects(locale: Locale): Subject[] {
  const copy = getMessages(locale).subjects;

  return subjectSlugs.map((slug, index) => ({
    slug,
    name: copy[slug].name,
    description: copy[slug].description,
    sortOrder: index + 1,
  }));
}

export async function getSubjects(locale: Locale): Promise<Subject[]> {
  if (!getSupabaseEnv()) {
    return getStaticSubjects(locale);
  }

  const supabase = await createSupabaseServerClient();
  const { data: subjectRows, error: subjectsError } = await supabase
    .from("subjects")
    .select("id, slug, sort_order")
    .eq("is_active", true)
    .order("sort_order");

  if (subjectsError) {
    throw new Error("Could not load the subject catalog from Supabase.", {
      cause: subjectsError,
    });
  }

  if (!subjectRows.length) {
    return [];
  }

  const { data: translations, error: translationsError } = await supabase
    .from("subject_translations")
    .select("subject_id, locale_code, name, description")
    .eq("locale_code", locale)
    .in(
      "subject_id",
      subjectRows.map((subject) => subject.id),
    );

  if (translationsError) {
    throw new Error("Could not load subject translations from Supabase.", {
      cause: translationsError,
    });
  }

  const translationsBySubjectId = new Map(
    translations.map((translation) => [translation.subject_id, translation]),
  );

  return subjectRows.map((subject) => {
    if (!isSubjectSlug(subject.slug)) {
      throw new Error(
        `Supabase returned an unsupported subject slug: ${subject.slug}`,
      );
    }

    const translation = translationsBySubjectId.get(subject.id);
    if (!translation) {
      throw new Error(
        `Missing ${locale} translation for subject "${subject.slug}".`,
      );
    }

    return {
      slug: subject.slug,
      name: translation.name,
      description: translation.description,
      sortOrder: subject.sort_order,
    };
  });
}
