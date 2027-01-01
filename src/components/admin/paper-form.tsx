"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Locale } from "@/lib/i18n/config";

type PaperSubject = {
  id: string;
  slug: string;
  translations: Partial<Record<Locale, string>>;
};

type PaperValue = {
  id: string;
  subject_id: string;
  exam_year: number;
  paper_number: number;
  paper_format: "mcq" | "structured" | "mixed";
  is_published: boolean;
  languages: Locale[];
};

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent";

export function PaperForm({
  subjects,
  paper,
}: {
  subjects: PaperSubject[];
  paper?: PaperValue;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [languages, setLanguages] = useState<Locale[]>(
    paper?.languages.length ? paper.languages : ["en"],
  );

  function toggleLanguage(locale: Locale) {
    setLanguages((current) =>
      current.includes(locale)
        ? current.filter((entry) => entry !== locale)
        : [...current, locale],
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = new FormData(event.currentTarget);
    const payload = {
      subjectId: String(form.get("subjectId") ?? ""),
      examYear: Number(form.get("examYear")),
      paperNumber: Number(form.get("paperNumber")),
      paperFormat: String(form.get("paperFormat")),
      languages,
      isPublished: form.get("isPublished") === "published",
    };
    setBusy(true);
    try {
      const response = await fetch(
        paper ? `/api/admin/papers/${paper.id}` : "/api/admin/papers",
        {
          method: paper ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(result.error ?? "Could not save this paper.");
        return;
      }
      router.push("/admin/papers");
      router.refresh();
    } catch {
      setMessage(
        "The paper could not be saved. Check your connection and retry.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="border-border bg-surface space-y-5 rounded-2xl border p-5 sm:p-7"
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-medium">
          Subject
          <select
            className={fieldClass}
            defaultValue={paper?.subject_id ?? ""}
            name="subjectId"
            required
          >
            <option disabled value="">
              Choose a subject
            </option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.translations.en ?? subject.slug}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium">
          Examination year
          <select
            className={fieldClass}
            defaultValue={paper?.exam_year ?? ""}
            name="examYear"
            required
          >
            <option disabled value="">
              Choose a year
            </option>
            {Array.from({ length: 11 }, (_, index) => 2016 + index).map(
              (year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ),
            )}
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium">
          Paper
          <select
            className={fieldClass}
            defaultValue={paper?.paper_number ?? 1}
            name="paperNumber"
          >
            <option value="1">Paper I</option>
            <option value="2">Paper II</option>
          </select>
        </label>
        <label className="space-y-2 text-sm font-medium">
          Format
          <select
            className={fieldClass}
            defaultValue={paper?.paper_format ?? "mcq"}
            name="paperFormat"
          >
            <option value="mcq">Multiple choice</option>
            <option value="structured">Structured / essay</option>
            <option value="mixed">Mixed</option>
          </select>
        </label>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">
          Source-paper languages
        </legend>
        <p className="text-muted text-xs leading-5">
          This records the authorised source medium. Public language
          availability still depends on published question translations.
        </p>
        <div className="flex flex-wrap gap-4">
          {(["en", "ta"] as const).map((locale) => (
            <label
              className="inline-flex min-h-10 items-center gap-2 text-sm"
              key={locale}
            >
              <input
                checked={languages.includes(locale)}
                onChange={() => toggleLanguage(locale)}
                type="checkbox"
              />
              {locale === "en" ? "English" : "Tamil"}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="space-y-2 text-sm font-medium">
        Paper status
        <select
          className={fieldClass}
          defaultValue={paper?.is_published ? "published" : "draft"}
          name="isPublished"
        >
          <option value="draft">Draft</option>
          <option value="published">
            Published (requires at least one published question)
          </option>
        </select>
      </label>
      {message && (
        <p
          className="bg-danger-soft text-danger rounded-xl p-3 text-sm"
          role="alert"
        >
          {message}
        </p>
      )}
      <button
        className="bg-accent inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60"
        disabled={busy || languages.length === 0}
        type="submit"
      >
        {busy ? "Saving…" : paper ? "Save paper" : "Create paper"}
      </button>
    </form>
  );
}
