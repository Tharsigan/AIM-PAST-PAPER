"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Compass,
  FileSearch,
  Home,
  LayoutDashboard,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";

type Messages = ReturnType<typeof getMessages>;

export function MobileBottomNav({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const pathname = usePathname();
  const items = [
    {
      href: `/${locale}`,
      label: messages.header.home,
      icon: Home,
      exact: true,
    },
    {
      href: `/${locale}/questions`,
      label: messages.header.pastPapers,
      icon: FileSearch,
      exact: false,
    },
    {
      href: `/${locale}/simulations`,
      label: messages.header.simulations,
      icon: Compass,
      exact: false,
    },
    {
      href: `/${locale}/dashboard/bookmarks`,
      label: messages.student.bookmarks,
      icon: Bookmark,
      exact: false,
    },
    {
      href: `/${locale}/dashboard`,
      label: messages.student.dashboard,
      icon: LayoutDashboard,
      exact: true,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="border-border bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur sm:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                  active ? "text-accent" : "text-muted hover:text-foreground"
                }`}
                href={href}
              >
                <Icon aria-hidden="true" size={18} />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
