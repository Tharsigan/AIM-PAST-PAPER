"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { getMessages } from "@/lib/i18n/messages";

type Collection = {
  id: string;
  name: string;
  questions: Array<{ id: string; title: string; href: string }>;
};

export function StudentCollectionManager({
  initialCollections,
  messages,
}: {
  initialCollections: Collection[];
  messages: ReturnType<typeof getMessages>;
}) {
  const [collections, setCollections] = useState(initialCollections);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function createCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload: unknown = await response.json();
      if (
        !response.ok ||
        !payload ||
        typeof payload !== "object" ||
        !("id" in payload) ||
        !("name" in payload)
      ) {
        setError(messages.student.profileError);
        return;
      }
      setCollections((current) => [
        {
          id: String(payload.id),
          name: String(payload.name),
          questions: [],
        },
        ...current,
      ]);
      setName("");
    } catch {
      setError(messages.student.profileError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form
        className="border-border bg-surface mt-5 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row"
        onSubmit={createCollection}
      >
        <label className="flex-1 space-y-1.5 text-sm font-semibold">
          {messages.student.collectionName}
          <input
            className="border-border bg-background min-h-11 w-full rounded-xl border px-3"
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </label>
        <div className="flex items-end">
          <Button disabled={busy} type="submit">
            {busy ? messages.student.saving : messages.student.createCollection}
          </Button>
        </div>
      </form>
      {error ? (
        <p className="text-error mt-2 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="mt-5 grid gap-4 lg:grid-cols-2">
        {collections.map((collection) => (
          <li
            className="border-border bg-surface rounded-2xl border p-5"
            key={collection.id}
          >
            <h2 className="text-foreground text-lg font-semibold">
              {collection.name}
            </h2>
            {collection.questions.length ? (
              <ul className="mt-3 space-y-2">
                {collection.questions.map((question) => (
                  <li key={question.id}>
                    <Link
                      className="text-accent hover:underline"
                      href={question.href}
                    >
                      {question.title}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted mt-2 text-sm">
                {messages.student.noResults}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
