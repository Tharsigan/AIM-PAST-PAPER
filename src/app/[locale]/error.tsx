"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const localeCandidate = pathname.split("/")[1] ?? "";
  const messages = getMessages(
    isLocale(localeCandidate) ? localeCandidate : "en",
  );

  useEffect(() => {
    console.error("Page rendering failed.", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center px-5 py-16 text-center">
      <h1 className="text-foreground text-3xl font-semibold tracking-tight">
        {messages.status.errorTitle}
      </h1>
      <p className="text-muted mt-3 max-w-lg">
        {messages.status.errorDescription}
      </p>
      <Button className="mt-7" onClick={reset}>
        {messages.status.retry}
      </Button>
    </main>
  );
}
