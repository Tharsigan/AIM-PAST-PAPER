"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { isLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/messages";

export default function Loading() {
  return (
    <Suspense fallback={<LoadingSkeleton label="Loading content…" />}>
      <LocalizedLoading />
    </Suspense>
  );
}

function LocalizedLoading() {
  const pathname = usePathname();
  const localeParam = pathname.split("/")[1] ?? "";
  const locale = isLocale(localeParam) ? localeParam : "en";
  return <LoadingSkeleton label={getMessages(locale).status.loading} />;
}

function LoadingSkeleton({ label }: { label: string }) {
  return (
    <main
      aria-busy="true"
      aria-label={label}
      className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-8 sm:py-16"
    >
      <div className="bg-surface-raised h-8 w-56 animate-pulse rounded-lg" />
      <div className="bg-surface-raised mt-8 h-64 animate-pulse rounded-[2rem]" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="bg-surface-raised h-48 animate-pulse rounded-3xl" />
        <div className="bg-surface-raised h-48 animate-pulse rounded-3xl" />
      </div>
      <span className="sr-only">{label}</span>
    </main>
  );
}
