import Link from "next/link";
import {
  BookOpenCheck,
  ClipboardList,
  FileStack,
  Gauge,
  Layers3,
  ShieldCheck,
} from "lucide-react";
import { AdminSignOut } from "@/components/admin/admin-sign-out";
import {
  hasAdminPermission,
  type AdminPermission,
  type AdminRole,
} from "@/lib/admin/authorization";
import type { ReactNode } from "react";

const navigation: Array<{
  href: string;
  label: string;
  icon: typeof Gauge;
  permission: AdminPermission;
}> = [
  {
    href: "/admin",
    label: "Overview",
    icon: Gauge,
    permission: "dashboard:read",
  },
  {
    href: "/admin/papers",
    label: "Papers",
    icon: FileStack,
    permission: "content:read",
  },
  {
    href: "/admin/import",
    label: "PDF Import",
    icon: FileStack,
    permission: "source:read",
  },
  {
    href: "/admin/questions",
    label: "Questions",
    icon: ClipboardList,
    permission: "content:read",
  },
  {
    href: "/admin/review",
    label: "Review queue",
    icon: BookOpenCheck,
    permission: "review:approve",
  },
  {
    href: "/admin/syllabus",
    label: "Syllabus",
    icon: Layers3,
    permission: "content:read",
  },
  {
    href: "/admin/coverage",
    label: "Coverage",
    icon: ShieldCheck,
    permission: "dashboard:read",
  },
  {
    href: "/admin/audit",
    label: "Audit log",
    icon: ShieldCheck,
    permission: "audit:read",
  },
];

export function AdminShell({
  children,
  email,
  role,
}: {
  children: ReactNode;
  email: string | null;
  role: AdminRole;
}) {
  const links = navigation.filter((item) =>
    hasAdminPermission(role, item.permission),
  );

  return (
    <div className="bg-background text-foreground min-h-screen">
      <header className="border-border bg-surface border-b">
        <div className="mx-auto flex min-h-16 max-w-[90rem] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link className="font-semibold tracking-tight" href="/admin">
            A/L Question Bank <span className="text-muted">/ Admin</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">{email ?? "Administrator"}</p>
              <p className="text-muted text-xs capitalize">{role}</p>
            </div>
            <AdminSignOut />
          </div>
        </div>
      </header>
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-[90rem] lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="border-border bg-surface border-b px-3 py-3 lg:border-r lg:border-b-0 lg:px-4 lg:py-6">
          <nav aria-label="Administrator navigation">
            <ul className="flex gap-1 overflow-x-auto lg:flex-col">
              {links.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 lg:flex"
                    href={href}
                  >
                    <Icon aria-hidden="true" size={17} />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
