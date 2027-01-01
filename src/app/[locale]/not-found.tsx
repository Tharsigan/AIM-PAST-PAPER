"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";

export default function NotFound() {
  return (
    <Suspense fallback={<NotFoundContent locale="en" />}>
      <LocalizedNotFound />
    </Suspense>
  );
}

function LocalizedNotFound() {
  const pathname = usePathname();
  const localeCandidate = pathname.split("/")[1] ?? "";
  const locale = isLocale(localeCandidate) ? localeCandidate : "en";
  return <NotFoundContent locale={locale} />;
}

function NotFoundContent({ locale }: { locale: "en" | "ta" }) {
  const messages = getMessages(locale);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center px-5 py-16 text-center">
      <p className="text-accent text-sm font-bold tracking-[0.16em] uppercase">
        404
      </p>
      <h1 className="text-foreground mt-4 text-3xl font-semibold tracking-tight">
        {messages.status.notFoundTitle}
      </h1>
      <p className="text-muted mt-3 max-w-lg">
        {messages.status.notFoundDescription}
      </p>
      <Link
        className="bg-accent text-accent-foreground hover:bg-accent-hover focus-visible:outline-accent mt-7 inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
        href={`/${locale}`}
      >
        {messages.status.goHome}
      </Link>
    </main>
  );
}
