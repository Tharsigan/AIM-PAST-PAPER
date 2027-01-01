import { notFound } from "next/navigation";
import Link from "next/link";
import { PaperForm } from "@/components/admin/paper-form";
import { PaperSourceManager } from "@/components/admin/paper-source-manager";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { hasAdminPermission } from "@/lib/admin/authorization";
import {
  getAdminPaperList,
  getAdminSubjects,
  getSourceRows,
} from "@/lib/admin/data";

export default async function AdminPaperDetailPage({
  params,
}: {
  params: Promise<{ paperId: string }>;
}) {
  const { paperId } = await params;
  const [papers, subjects, admin] = await Promise.all([
    getAdminPaperList(),
    getAdminSubjects(),
    getCurrentAdmin(),
  ]);
  const paper = papers.find((item) => item.id === paperId);
  if (!paper) notFound();

  const canEdit = Boolean(
    admin && hasAdminPermission(admin.role, "content:write"),
  );
  const canManageSources = Boolean(
    admin && hasAdminPermission(admin.role, "source:write"),
  );
  const sources = canManageSources ? await getSourceRows(paperId) : [];
  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <header>
        <Link
          className="text-accent text-sm font-semibold hover:underline"
          href="/admin/papers"
        >
          ← Paper management
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          Paper {paper.paper_number} · {paper.exam_year}
        </h1>
      </header>
      {canEdit ? (
        <PaperForm subjects={subjects} paper={paper} />
      ) : (
        <dl className="border-border bg-surface grid gap-3 rounded-2xl border p-5 sm:grid-cols-2">
          <div>
            <dt className="text-muted text-xs">Subject</dt>
            <dd className="mt-1 font-semibold">
              {paper.subject?.translations.en ?? paper.subject?.slug}
            </dd>
          </div>
          <div>
            <dt className="text-muted text-xs">Status</dt>
            <dd className="mt-1 font-semibold">
              {paper.is_published ? "Published" : "Draft"}
            </dd>
          </div>
        </dl>
      )}
      {canManageSources && (
        <PaperSourceManager paperId={paperId} sources={sources} />
      )}
    </div>
  );
}
