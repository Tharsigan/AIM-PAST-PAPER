"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type {
  AdminRole,
  QuestionWorkflowStatus,
} from "@/lib/admin/authorization";

const nextStates: Record<QuestionWorkflowStatus, QuestionWorkflowStatus[]> = {
  draft: ["review"],
  review: ["approved", "draft"],
  approved: ["published", "draft"],
  published: ["draft"],
};

export function WorkflowActions({
  questionId,
  status,
  role,
}: {
  questionId: string;
  status: QuestionWorkflowStatus;
  role: AdminRole;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const actions = nextStates[status].filter((next) => {
    if (next === "approved") return role === "admin" || role === "reviewer";
    if (next === "published") return role === "admin" || role === "publisher";
    if (next === "draft" && status === "review") {
      return role === "admin" || role === "editor" || role === "reviewer";
    }
    return role === "admin" || role === "editor";
  });

  async function transition(workflowStatus: QuestionWorkflowStatus) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/questions/${questionId}/workflow`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ workflowStatus }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(result.error ?? "Could not update question status.");
        return;
      }
      router.refresh();
    } catch {
      setMessage(
        "The status could not be changed. Check your connection and retry.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!actions.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions.map((workflowStatus) => (
        <button
          className="border-border bg-surface hover:bg-surface-raised min-h-10 rounded-xl border px-3 text-sm font-semibold capitalize disabled:opacity-60"
          disabled={busy}
          key={workflowStatus}
          onClick={() => void transition(workflowStatus)}
          type="button"
        >
          {busy
            ? "Saving…"
            : workflowStatus === "draft" && status === "review"
              ? "Reject to draft"
              : `Move to ${workflowStatus}`}
        </button>
      ))}
      {message && (
        <span className="text-danger basis-full text-sm" role="alert">
          {message}
        </span>
      )}
    </div>
  );
}
