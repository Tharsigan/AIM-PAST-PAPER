import type { ReactNode } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { requireStudent } from "@/lib/student/auth";

export const instant = false;

export default async function StudentDashboardLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await connection();
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireStudent(locale);
  return children;
}
