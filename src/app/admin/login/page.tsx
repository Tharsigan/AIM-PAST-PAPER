import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { getSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign in",
};

export const instant = false;

type SearchParams = Promise<{ denied?: string }>;

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await connection();
  const admin = await getCurrentAdmin();
  if (admin) {
    redirect("/admin");
  }
  const { denied } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-12">
      <div className="border-border bg-surface shadow-card rounded-3xl border p-6 sm:p-8">
        <p className="text-accent text-xs font-bold tracking-[0.14em] uppercase">
          A/L Question Bank
        </p>
        <h1 className="text-foreground mt-3 text-2xl font-semibold tracking-tight">
          Administrator sign in
        </h1>
        <p className="text-muted mt-2 text-sm leading-6">
          Sign in with an account that has an administrator role.
        </p>
        {denied ? (
          <p
            className="border-error/30 bg-error/10 text-error mt-5 rounded-xl border p-3 text-sm"
            role="alert"
          >
            This account does not have access to the content dashboard.
          </p>
        ) : null}
        <AdminLoginForm configured={Boolean(getSupabaseEnv())} />
      </div>
    </main>
  );
}
