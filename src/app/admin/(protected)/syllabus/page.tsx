import { SyllabusManager } from "@/components/admin/syllabus-manager";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { hasAdminPermission } from "@/lib/admin/authorization";
import { getAdminSyllabusData } from "@/lib/admin/data";

export default async function AdminSyllabusPage() {
  const [data, admin] = await Promise.all([
    getAdminSyllabusData(),
    getCurrentAdmin(),
  ]);
  const canEdit = Boolean(
    admin && hasAdminPermission(admin.role, "content:write"),
  );
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">
          Syllabus management
        </h1>
        <p className="text-muted mt-2 max-w-3xl text-sm leading-6">
          Manage versioned subject units and nested topics. No official syllabus
          content is preloaded or fabricated.
        </p>
      </header>
      {canEdit ? (
        <SyllabusManager
          subjects={data.subjects}
          units={data.units}
          versions={data.versions}
        />
      ) : (
        <div className="space-y-3">
          {data.units.map((unit) => (
            <article
              className="border-border bg-surface rounded-xl border p-4"
              key={unit.id}
            >
              <p className="font-semibold">
                {unit.translations.en?.title ??
                  unit.translations.ta?.title ??
                  unit.slug}
              </p>
              <p className="text-muted mt-1 text-xs">
                {unit.version?.version_label} ·{" "}
                {unit.is_published ? "Published" : "Draft"}
              </p>
            </article>
          ))}
          {!data.units.length && (
            <p className="border-border text-muted rounded-xl border border-dashed p-6 text-sm">
              No syllabus units have been entered.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
