"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localeLabels, locales, type Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

type LanguageSwitcherProps = {
  locale: Locale;
  messages: Messages;
};

export function LanguageSwitcher({ locale, messages }: LanguageSwitcherProps) {
  const pathname = usePathname();

  return (
    <div
      aria-label={messages.header.changeLanguage}
      className="border-border bg-surface inline-flex items-center rounded-xl border p-0.5"
      role="group"
    >
      {locales.map((targetLocale) => {
        const localizedPath = pathname.replace(
          /^\/(en|ta)(?=\/|$)/,
          `/${targetLocale}`,
        );
        const href =
          localizedPath === pathname ? `/${targetLocale}` : localizedPath;
        const active = targetLocale === locale;
        const label = localeLabels[targetLocale];

        return (
          <Link
            aria-current={active ? "page" : undefined}
            aria-label={`${messages.header.changeLanguage}: ${label.english}`}
            className={`inline-flex min-h-8 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-sm ${
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:text-foreground hover:bg-surface-raised"
            }`}
            href={href}
            key={targetLocale}
            lang={targetLocale}
          >
            {label.short}
          </Link>
        );
      })}
    </div>
  );
}
