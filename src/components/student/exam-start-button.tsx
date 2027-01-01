"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

const examLaunchSchema = z.object({
  attemptId: z.uuid(),
  locale: z.enum(["en", "ta"]),
});

export function ExamStartButton({
  paperId,
  locale,
  messages,
}: {
  paperId: string;
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signInRequired, setSignInRequired] = useState(false);

  async function start() {
    setBusy(true);
    setError("");
    setSignInRequired(false);
    try {
      const response = await fetch("/api/v1/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paperId, locale }),
      });
      if (response.status === 401) {
        setSignInRequired(true);
        return;
      }
      const payload: unknown = await response.json();
      if (!response.ok) {
        setError(
          response.status === 409
            ? messages.student.examInProgress
            : messages.student.examUnavailable,
        );
        return;
      }
      const parsed = examLaunchSchema.safeParse(payload);
      if (!parsed.success) {
        setError(messages.student.examUnavailable);
        return;
      }
      router.push(`/${parsed.data.locale}/exam/${parsed.data.attemptId}`);
    } catch {
      setError(messages.student.examUnavailable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button disabled={busy} onClick={start} type="button">
        {busy ? messages.student.saving : messages.student.startExam}
      </Button>
      {signInRequired ? (
        <p className="text-muted mt-2 text-sm">
          <Link
            className="text-accent font-semibold underline"
            href={`/${locale}/login`}
          >
            {messages.student.signIn}
          </Link>
        </p>
      ) : null}
      {error ? (
        <p className="text-error mt-2 text-sm" role="alert">
          {error}
          {error === messages.student.examInProgress ? (
            <>
              {" "}
              <Link className="underline" href={`/${locale}/dashboard`}>
                {messages.student.dashboard}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
