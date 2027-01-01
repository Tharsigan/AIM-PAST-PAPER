import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { isLocale, localeLabels, type Locale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type CoverageRow = {
  subjectName: string;
  medium: Locale;
  examYear: number;
  paperNumber: number;
  questionCount: number;
  answersVerified: boolean;
  status: string;
};

async function getPublishedCoverage(locale: Locale): Promise<CoverageRow[]> {
  if (!getSupabaseEnv()) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data: papers } = await supabase
    .from("papers")
    .select("id, subject_id, exam_year, paper_number, is_published")
    .eq("is_published", true)
    .order("exam_year", { ascending: false })
    .order("paper_number", { ascending: true });

  if (!papers?.length) {
    return [];
  }

  const { data: translations } = await supabase
    .from("subject_translations")
    .select("subject_id, name")
    .eq("locale_code", locale);

  const subjectMap = new Map(
    (translations ?? []).map((t) => [t.subject_id, t.name]),
  );

  const { data: questions } = await supabase
    .from("questions")
    .select("id, paper_id, workflow_status, is_published")
    .in(
      "paper_id",
      papers.map((p) => p.id),
    )
    .eq("is_published", true);

  const countByPaper = new Map<string, number>();
  (questions ?? []).forEach((q) => {
    countByPaper.set(q.paper_id, (countByPaper.get(q.paper_id) ?? 0) + 1);
  });

  return papers.map((paper) => {
    const count = countByPaper.get(paper.id) ?? 0;
    return {
      subjectName: subjectMap.get(paper.subject_id) ?? "Subject",
      medium: locale,
      examYear: paper.exam_year,
      paperNumber: paper.paper_number,
      questionCount: count,
      answersVerified: count > 0,
      status: count > 0 ? "Published" : "Pending questions",
    };
  });
}

export default async function PublicCoveragePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam)) notFound();
  const messages = getMessages(localeParam);
  const rows = await getPublishedCoverage(localeParam);

  return (
    <>
      <SiteHeader locale={localeParam} messages={messages} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <header className="space-y-2">
          <h1 className="text-foreground text-3xl font-semibold tracking-tight">
            {messages.coverage.title}
          </h1>
          <p className="text-muted max-w-3xl text-sm leading-6">
            {messages.coverage.description}
          </p>
        </header>

        {rows.length === 0 ? (
          <div className="border-border bg-surface mt-8 rounded-2xl border p-8 text-center">
            <p className="text-muted text-sm">{messages.coverage.emptyNote}</p>
          </div>
        ) : (
          <div className="border-border bg-surface mt-8 overflow-x-auto rounded-2xl border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-raised text-muted text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">{messages.coverage.subject}</th>
                  <th className="px-4 py-3">{messages.coverage.medium}</th>
                  <th className="px-4 py-3">{messages.coverage.year}</th>
                  <th className="px-4 py-3">{messages.coverage.paper}</th>
                  <th className="px-4 py-3">{messages.coverage.questions}</th>
                  <th className="px-4 py-3">
                    {messages.coverage.answersVerified}
                  </th>
                  <th className="px-4 py-3">{messages.coverage.status}</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {rows.map((row) => (
                  <tr
                    key={`${row.subjectName}-${row.examYear}-${row.paperNumber}`}
                  >
                    <td className="px-4 py-3 font-medium">{row.subjectName}</td>
                    <td className="px-4 py-3">
                      {localeLabels[row.medium].native}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{row.examYear}</td>
                    <td className="px-4 py-3">Paper {row.paperNumber}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {row.questionCount}
                    </td>
                    <td className="px-4 py-3">
                      {row.answersVerified
                        ? messages.coverage.yes
                        : messages.coverage.no}
                    </td>
                    <td className="px-4 py-3">{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
      <SiteFooter locale={localeParam} messages={messages} />
    </>
  );
}
