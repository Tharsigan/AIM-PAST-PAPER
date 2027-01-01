"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;
const collectionsSchema = z.array(
  z.object({ id: z.uuid(), name: z.string() }).passthrough(),
);

export function CollectionPicker({
  questionId,
  locale,
  messages,
}: {
  questionId: string;
  locale: Locale;
  messages: Messages;
}) {
  const [collections, setCollections] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [selectedId, setSelectedId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/v1/collections", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Collections are unavailable.");
        const parsed = collectionsSchema.safeParse(await response.json());
        if (!parsed.success) throw new Error("Collections are invalid.");
        if (active) {
          setCollections(parsed.data.map(({ id, name }) => ({ id, name })));
        }
      })
      .catch(() => {
        if (active) setError(messages.student.profileError);
      });
    return () => {
      active = false;
    };
  }, [messages.student.profileError]);

  async function addToCollection() {
    if (!selectedId) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(
        `/api/v1/collections/${selectedId}/questions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId }),
        },
      );
      if (!response.ok) {
        setError(messages.student.profileError);
        return;
      }
      setMessage(messages.student.saved);
    } catch {
      setError(messages.student.profileError);
    } finally {
      setBusy(false);
    }
  }

  if (!collections.length && !error) {
    return (
      <p className="text-muted text-sm">
        <Link
          className="text-accent font-semibold underline underline-offset-4"
          href={`/${locale}/dashboard/collections`}
        >
          {messages.student.openCollections}
        </Link>
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <label className="text-foreground block space-y-1.5 text-sm font-semibold">
        {messages.student.addToCollection}
        <select
          className="border-border bg-background min-h-11 w-full rounded-xl border px-3"
          onChange={(event) => setSelectedId(event.target.value)}
          value={selectedId}
        >
          <option value="">{messages.student.collections}</option>
          {collections.map((collection) => (
            <option key={collection.id} value={collection.id}>
              {collection.name}
            </option>
          ))}
        </select>
      </label>
      <Button
        disabled={!selectedId || busy}
        onClick={addToCollection}
        type="button"
        variant="outline"
      >
        {messages.student.addToCollection}
      </Button>
      {message ? (
        <p className="text-success text-xs" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-error text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
