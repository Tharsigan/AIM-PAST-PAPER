import { localeLabels } from "@/lib/i18n/config";
import { getCoverageMatrix } from "@/lib/admin/data";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { connection } from "next/server";

export default async function AdminCoveragePage() {
  await connection();
  const supabase = await createSupabaseAuthServerClient();
  const coverage = await getCoverageMatrix(supabase);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Content coverage</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">All 88 subject/year/paper/language combinations for 2016–2026. A cell is complete only when its paper is published and its questions have non-empty translated statements.</p>
        </div>
        <p className="text-2xl font-semibold tabular-nums">{coverage.averagePercent}% overall</p>
      </header>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[70rem] text-left text-xs">
          <thead className="bg-surface-raised uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-3">Subject</th>
              <th className="px-3 py-3">Year</th>
              <th className="px-3 py-3">Paper</th>
              <th className="px-3 py-3">Language</th>
              <th className="px-3 py-3">Paper record</th>
              <th className="px-3 py-3">Published Q</th>
              <th className="px-3 py-3">Translated Q</th>
              <th className="px-3 py-3">Unpublished Q</th>
              <th className="px-3 py-3">Missing translations</th>
              <th className="px-3 py-3">Completion</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {coverage.cells.map((cell) => (
              <tr key={`${cell.subjectSlug}-${cell.examYear}-${cell.paperNumber}-${cell.locale}`}>
                <td className="px-3 py-3 font-semibold capitalize">{cell.subjectSlug}</td>
                <td className="px-3 py-3 tabular-nums">{cell.examYear}</td>
                <td className="px-3 py-3">Paper {cell.paperNumber}</td>
                <td className="px-3 py-3">{localeLabels[cell.locale].english}</td>
                <td className="px-3 py-3">{cell.paperExists ? cell.paperPublished ? "Published" : "Draft" : "Missing"}</td>
                <td className="px-3 py-3 tabular-nums">{cell.publishedQuestions}/{cell.totalQuestions}</td>
                <td className="px-3 py-3 tabular-nums">{cell.translatedQuestions}</td>
                <td className="px-3 py-3 tabular-nums">{cell.unpublishedQuestions}</td>
                <td className="px-3 py-3 tabular-nums">{cell.missingTranslations}</td>
                <td className="px-3 py-3 font-semibold tabular-nums">{cell.completionPercent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
