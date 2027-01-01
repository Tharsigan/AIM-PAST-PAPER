import { NextResponse } from "next/server";
import { searchPublishedQuestions } from "@/lib/question-bank/search";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { questionSearchParamsSchema } from "@/lib/student/validation";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const searchParam = (name: string) => {
    const value = url.searchParams.get(name)?.trim();
    return value || undefined;
  };
  const parsed = questionSearchParamsSchema.safeParse({
    query: searchParam("q"),
    subject: searchParam("subject"),
    year: searchParam("year"),
    unit: searchParam("unit"),
    kind: searchParam("kind"),
    difficulty: searchParam("difficulty"),
    language: searchParam("language") ?? "en",
    page: url.searchParams.get("page") ?? 1,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid question search filters." },
      { status: 400 },
    );
  }
  if (!getSupabaseEnv()) {
    return NextResponse.json(
      { error: "Question search is not configured." },
      { status: 503 },
    );
  }

  const filters = parsed.data;
  const results = await searchPublishedQuestions({
    query: filters.query,
    subjectSlug: filters.subject,
    examYear: filters.year,
    unitId: filters.unit,
    kind: filters.kind,
    difficulty: filters.difficulty,
    contentLocale: filters.language,
    page: filters.page,
  });
  return NextResponse.json(results, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
