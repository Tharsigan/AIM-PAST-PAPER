import { getAdminAuditLog } from "@/lib/admin/data";

export default async function AdminAuditPage() {
  const entries = await getAdminAuditLog();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">
          Administrator audit log
        </h1>
        <p className="text-muted mt-2 text-sm">
          Latest {entries.length} recorded content and workflow mutations.
        </p>
      </header>
      {entries.length ? (
        <div className="border-border bg-surface overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="bg-surface-raised text-muted text-xs tracking-wide uppercase">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Record</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {new Date(entry.created_at).toLocaleString()}
                  </td>
                  <td className="max-w-48 truncate px-4 py-3 font-mono text-xs">
                    {entry.actor_id ?? "System / removed user"}
                  </td>
                  <td className="px-4 py-3 capitalize">{entry.action}</td>
                  <td className="px-4 py-3">{entry.entity_type}</td>
                  <td className="max-w-48 truncate px-4 py-3 font-mono text-xs">
                    {entry.entity_id ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="border-border text-muted rounded-xl border border-dashed p-6 text-sm">
          No audit entries have been recorded.
        </p>
      )}
    </div>
  );
}
