"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

export function QuestionBookmarkButton({
  questionId,
  bookmarked: initialBookmarked,
  signedIn,
  locale,
  messages,
}: {
  questionId: string;
  bookmarked: boolean;
  signedIn: boolean;
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
}) {
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/bookmarks/${questionId}`, {
        method: bookmarked ? "DELETE" : "PUT",
      });
      if (!response.ok) {
        setError(messages.student.profileError);
        return;
      }
      setBookmarked(!bookmarked);
    } catch {
      setError(messages.student.profileError);
    } finally {
      setBusy(false);
    }
  }

  if (!signedIn) {
    return (
      <Link
        className="border-border bg-surface text-foreground inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
        href={`/${locale}/login`}
      >
        <Bookmark aria-hidden="true" size={17} />
        {messages.student.signIn}
      </Link>
    );
  }

  return (
    <div>
      <Button disabled={busy} onClick={toggle} type="button" variant="outline">
        {busy ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" size={17} />
        ) : (
          <Bookmark aria-hidden="true" size={17} />
        )}
        {bookmarked ? messages.student.bookmarked : messages.student.bookmark}
      </Button>
      {error ? (
        <p className="text-error mt-2 text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
