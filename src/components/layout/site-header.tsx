import Link from "next/link";
import { Atom } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";

type Messages = ReturnType<typeof getMessages>;

type SiteHeaderProps = {
  locale: Locale;
  messages: Messages;
};

export function SiteHeader({ locale, messages }: SiteHeaderProps) {
  return (
    <header className="border-border bg-background/90 border-b">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex min-h-[4.5rem] items-center justify-between gap-4">
          <Link
            aria-label={messages.header.home}
            className="text-foreground focus-visible:outline-accent flex min-h-11 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
            href={`/${locale}`}
          >
            <span className="bg-accent text-accent-foreground flex size-9 items-center justify-center rounded-xl">
              <Atom aria-hidden="true" size={20} strokeWidth={1.8} />
            </span>
            <span className="text-sm font-bold tracking-tight sm:text-base">
              {messages.metadata.title}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher locale={locale} messages={messages} />
            <ThemeToggle messages={messages} />
          </div>
        </div>
        <nav
          aria-label={messages.header.subjects}
          className="border-border flex gap-2 overflow-x-auto border-t py-2 md:justify-end"
        >
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/physics`}
          >
            {messages.subjects.physics.name}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/combined-mathematics`}
          >
            {messages.subjects["combined-mathematics"].name}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/pure-mathematics`}
          >
            {messages.subjects["pure-mathematics"].name}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/applied-mathematics`}
          >
            {messages.subjects["applied-mathematics"].name}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/chemistry`}
          >
            {messages.subjects.chemistry.name}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/questions`}
          >
            {messages.student.searchTitle}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/simulations`}
          >
            {messages.header.simulations}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/coverage`}
          >
            {messages.header.coverage}
          </Link>
          <Link
            className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-9 shrink-0 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2"
            href={`/${locale}/dashboard`}
          >
            {messages.student.dashboard}
          </Link>
        </nav>
      </div>
    </header>
  );
}
