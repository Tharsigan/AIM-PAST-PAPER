"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import { getOtherLocale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

type LanguageSwitcherProps = {
  locale: Locale;
  messages: Messages;
};

export function LanguageSwitcher({ locale, messages }: LanguageSwitcherProps) {
  const pathname = usePathname();
  const otherLocale = getOtherLocale(locale);
  const localizedPath = pathname.replace(
    /^\/(en|ta)(?=\/|$)/,
    `/${otherLocale}`,
  );
  const href = localizedPath === pathname ? `/${otherLocale}` : localizedPath;
  const label =
    otherLocale === "en"
      ? messages.header.switchToEnglish
      : messages.header.switchToTamil;

  return (
    <Link
      aria-label={label}
      className="border-border text-foreground hover:bg-surface-raised focus-visible:outline-accent inline-flex min-h-10 items-center justify-center rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      href={href}
      lang={otherLocale}
    >
      {otherLocale === "en" ? messages.header.english : messages.header.tamil}
    </Link>
  );
}
