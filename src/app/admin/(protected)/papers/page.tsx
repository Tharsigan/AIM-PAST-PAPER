import Link from "next/link";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { hasAdminPermission } from "@/lib/admin/authorization";
import { getAdminPaperList } from "@/lib/admin/data";

export default async function AdminPapersPage() {
  const [papers, admin] = await Promise.all([
    getAdminPaperList(),
    getCurrentAdmin(),
  ]);
  const canEdit = Boolean(
    admin && hasAdminPermission(admin.role, "content:write"),
  );
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            Paper management
          </h1>
          <p className="text-muted mt-2 text-sm">
            Organise authorised exam papers by subject, year, paper number, and
            source language.
          </p>
        </div>
        {canEdit && (
          <Link
            className="bg-accent inline-flex min-h-10 items-center rounded-xl px-4 text-sm font-semibold text-white"
            href="/admin/papers/new"
          >
            Create paper
          </Link>
        )}
      </header>
      {papers.length ? (
        <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="bg-surface-raised text-muted text-xs tracking-wide uppercase">
              <tr>
                <th className="px-4 py-3">Subject / year</th>
                <th className="px-4 py-3">Paper</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Source languages</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {papers.map((paper) => (
                <tr key={paper.id}>
                  <td className="px-4 py-4 font-medium">
                    {paper.subject?.translations.en ??
                      paper.subject?.slug ??
                      "Unknown subject"}{" "}
                    · {paper.exam_year}
                  </td>
                  <td className="px-4 py-4">Paper {paper.paper_number}</td>
                  <td className="px-4 py-4 capitalize">{paper.paper_format}</td>
                  <td className="px-4 py-4">
                    {paper.languages
                      .map((locale) => (locale === "en" ? "English" : "Tamil"))
                      .join(", ") || "Not set"}
                  </td>
                  <td className="px-4 py-4">
                    {paper.is_published ? "Published" : "Draft"}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <Link
                      className="text-accent font-semibold hover:underline"
                      href={`/admin/papers/${paper.id}`}
                    >
                      {canEdit ? "Manage" : "View"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="border-border bg-surface text-muted rounded-2xl border border-dashed p-8 text-sm">
          No papers have been entered. Create a paper only when an authorised
          source is available.
        </p>
      )}
    </div>
  );
}
