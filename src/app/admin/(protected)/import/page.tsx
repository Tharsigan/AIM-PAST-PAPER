import { connection } from "next/server";
import { PdfImportWorkspace } from "@/components/admin/pdf-import-workspace";
import { requireAdminPermission } from "@/lib/admin/auth";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";

export default async function AdminImportPage() {
  await connection();
  await requireAdminPermission("source:read");
  const supabase = await createSupabaseAuthServerClient();

  const { data: jobs } = await supabase
    .from("paper_import_jobs")
    .select(
      "id, subject_slug, exam_year, paper_number, locale_code, extraction_method, status, source_filename, source_reference, extracted_count, verified_count, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(30);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">
          PDF &amp; OCR Paper Import
        </h1>
        <p className="text-muted mt-2 max-w-3xl text-sm leading-6">
          Ingest historical GCE A/L papers from official Department of
          Examinations documents, segment MCQs and structured questions, match
          marking schemes, and verify before publishing.
        </p>
      </header>
      <PdfImportWorkspace initialJobs={jobs ?? []} />
    </div>
  );
}
