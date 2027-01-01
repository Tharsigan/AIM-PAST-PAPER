"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

type SubjectChoice = { id: string; name: string };

export function StudentProfileForm({
  displayName,
  preferredLocale,
  preferredSubjectId,
  subjects,
  messages,
}: {
  displayName: string;
  preferredLocale: Locale;
  preferredSubjectId: string | null;
  subjects: SubjectChoice[];
  messages: ReturnType<typeof getMessages>;
}) {
  const [name, setName] = useState(displayName);
  const [language, setLanguage] = useState<Locale>(preferredLocale);
  const [subjectId, setSubjectId] = useState(preferredSubjectId ?? "");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: name,
          preferredLocale: language,
          preferredSubjectId: subjectId || null,
        }),
      });
      if (!response.ok) {
        setError(messages.student.profileError);
        return;
      }
      setStatus(messages.student.profileSaved);
    } catch {
      setError(messages.student.profileError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="border-border bg-surface mt-5 space-y-4 rounded-3xl border p-5 sm:p-7"
      onSubmit={save}
    >
      <label className="block space-y-1.5 text-sm font-semibold">
        {messages.student.displayName}
        <input
          className="border-border bg-background min-h-11 w-full rounded-xl border px-3"
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          required
          value={name}
        />
      </label>
      <label className="block space-y-1.5 text-sm font-semibold">
        {messages.student.preferredLanguage}
        <select
          className="border-border bg-background min-h-11 w-full rounded-xl border px-3"
          onChange={(event) => setLanguage(event.target.value as Locale)}
          value={language}
        >
          <option value="en">{messages.header.english}</option>
          <option value="ta">{messages.header.tamil}</option>
        </select>
      </label>
      <label className="block space-y-1.5 text-sm font-semibold">
        {messages.student.preferredSubject}
        <select
          className="border-border bg-background min-h-11 w-full rounded-xl border px-3"
          onChange={(event) => setSubjectId(event.target.value)}
          value={subjectId}
        >
          <option value="">{messages.student.allSubjects}</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name}
            </option>
          ))}
        </select>
      </label>
      {status ? (
        <p className="text-success text-sm" role="status">
          {status}
        </p>
      ) : null}
      {error ? (
        <p className="text-error text-sm" role="alert">
          {error}
        </p>
      ) : null}
      <Button disabled={busy} type="submit">
        {busy ? messages.student.saving : messages.student.saveProfile}
      </Button>
    </form>
  );
}
