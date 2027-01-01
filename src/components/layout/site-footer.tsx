import Link from "next/link";
import { Atom } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

export function SiteFooter({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  return (
    <footer className="border-border mt-16 border-t">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-9 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <Link
            className="text-foreground inline-flex items-center gap-2 font-semibold"
            href={`/${locale}`}
          >
            <span className="bg-accent text-accent-foreground flex size-8 items-center justify-center rounded-lg">
              <Atom aria-hidden="true" size={17} />
            </span>
            {messages.metadata.title}
          </Link>
          <p className="text-muted mt-2 max-w-xl text-xs leading-5">
            {messages.metadata.description}
          </p>
        </div>
        <nav
          aria-label={messages.header.subjects}
          className="flex flex-wrap gap-x-5 gap-y-2 text-sm"
        >
          <Link
            className="text-muted hover:text-foreground"
            href={`/${locale}`}
          >
            {messages.header.home}
          </Link>
          <Link
            className="text-muted hover:text-foreground"
            href={`/${locale}/physics`}
          >
            {messages.subjects.physics.name}
          </Link>
          <Link
            className="text-muted hover:text-foreground"
            href={`/${locale}/chemistry`}
          >
            {messages.subjects.chemistry.name}
          </Link>
          <Link
            className="text-muted hover:text-foreground"
            href={`/${locale}/questions`}
          >
            {messages.student.searchTitle}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
