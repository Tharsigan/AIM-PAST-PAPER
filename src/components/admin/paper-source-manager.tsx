"use client";

import { useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type SourceRecord = {
  id: string;
  source_name: string;
  file_name: string;
  authorization_note: string;
  created_at: string;
};

export function PaperSourceManager({
  paperId,
  sources,
}: {
  paperId: string;
  sources: SourceRecord[];
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || !file.size) {
      setMessage("Choose a PDF file to upload.");
      return;
    }
    if (
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf") ||
      file.size > 50 * 1024 * 1024
    ) {
      setMessage("Choose a PDF file smaller than 50 MB.");
      return;
    }

    const safeFileName = file.name.replace(/[^A-Za-z0-9._-]/g, "-");
    const storagePath = `${paperId}/${crypto.randomUUID()}-${safeFileName}`;
    const supabase = createSupabaseBrowserClient();
    let uploaded = false;
    setBusy(true);
    try {
      const { error: uploadError } = await supabase.storage
        .from("question-sources")
        .upload(storagePath, file, {
          cacheControl: "0",
          contentType: "application/pdf",
          upsert: false,
        });
      if (uploadError) {
        setMessage("The PDF upload failed. Verify your access and retry.");
        return;
      }
      uploaded = true;

      const response = await fetch(`/api/admin/papers/${paperId}/sources`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sourceName: String(data.get("sourceName") ?? ""),
          fileName: file.name,
          storagePath,
          authorizationNote: String(data.get("authorizationNote") ?? ""),
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        const { error: cleanupError } = await supabase.storage
          .from("question-sources")
          .remove([storagePath]);
        if (cleanupError) {
          console.error(
            "Could not remove an unregistered private PDF.",
            cleanupError,
          );
        }
        setMessage(result.error ?? "Could not save source-document details.");
        return;
      }
      form.reset();
      window.location.reload();
    } catch (error) {
      if (uploaded) {
        const { error: cleanupError } = await supabase.storage
          .from("question-sources")
          .remove([storagePath]);
        if (cleanupError) {
          console.error("Could not remove an unregistered private PDF.", {
            cause: cleanupError,
            error,
          });
        }
      }
      setMessage(
        "The PDF could not be uploaded. Check your connection and retry.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border-border bg-surface space-y-5 rounded-2xl border p-5 sm:p-7">
      <div>
        <h2 className="text-lg font-semibold">Authorised source documents</h2>
        <p className="text-muted mt-1 text-sm leading-6">
          PDFs are stored in the private question-sources bucket. Only
          authorised editors can open temporary download links.
        </p>
      </div>
      {sources.length > 0 ? (
        <ul className="divide-border border-border divide-y rounded-xl border">
          {sources.map((source) => (
            <li
              className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              key={source.id}
            >
              <div>
                <p className="font-medium">
                  {source.source_name}{" "}
                  <span className="text-muted text-xs">
                    ({source.file_name})
                  </span>
                </p>
                <p className="text-muted mt-1 text-xs leading-5">
                  {source.authorization_note}
                </p>
              </div>
              <a
                className="text-accent inline-flex min-h-9 items-center text-sm font-semibold underline-offset-4 hover:underline"
                href={`/api/admin/papers/${paperId}/sources/${source.id}/download`}
              >
                Download PDF
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-border text-muted rounded-xl border border-dashed px-4 py-5 text-sm">
          No source documents are attached.
        </p>
      )}
      <form
        className="border-border grid gap-4 border-t pt-5 sm:grid-cols-2"
        onSubmit={submit}
      >
        <label className="space-y-2 text-sm font-medium">
          Source name
          <input
            className="border-border bg-background min-h-11 w-full rounded-xl border px-3 text-sm"
            maxLength={240}
            name="sourceName"
            placeholder="e.g. Department of Examinations paper"
            required
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          PDF file (max 50 MB)
          <input
            className="border-border bg-background min-h-11 w-full rounded-xl border px-3 py-2 text-sm"
            accept="application/pdf,.pdf"
            name="file"
            required
            type="file"
          />
        </label>
        <label className="space-y-2 text-sm font-medium sm:col-span-2">
          Authorisation / provenance note
          <textarea
            className="border-border bg-background min-h-24 w-full rounded-xl border px-3 py-2 text-sm"
            maxLength={2000}
            minLength={5}
            name="authorizationNote"
            required
          />
        </label>
        {message && (
          <p
            className="text-sm text-red-700 sm:col-span-2 dark:text-red-300"
            role="alert"
          >
            {message}
          </p>
        )}
        <button
          className="bg-accent min-h-11 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2 sm:justify-self-start"
          disabled={busy}
          type="submit"
        >
          {busy ? "Uploading…" : "Upload authorised PDF"}
        </button>
      </form>
    </section>
  );
}
