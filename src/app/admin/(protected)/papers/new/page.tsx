import Link from "next/link";
import { PaperForm } from "@/components/admin/paper-form";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { hasAdminPermission } from "@/lib/admin/authorization";
import { getAdminSubjects } from "@/lib/admin/data";

export default async function NewPaperPage() {
  const [admin, subjects] = await Promise.all([
    getCurrentAdmin(),
    getAdminSubjects(),
  ]);
  const canEdit = Boolean(
    admin && hasAdminPermission(admin.role, "content:write"),
  );
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <Link
          className="text-accent text-sm font-semibold hover:underline"
          href="/admin/papers"
        >
          ← Paper management
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          Create a paper
        </h1>
      </header>
      {canEdit ? (
        <PaperForm subjects={subjects} />
      ) : (
        <p className="border-border rounded-xl border p-4 text-sm">
          Your role cannot create papers.
        </p>
      )}
    </div>
  );
}
