"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AdminLoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setErrorMessage(
          "Sign-in failed. Check your credentials and try again.",
        );
        return;
      }

      const sessionResponse = await fetch("/api/admin/session", {
        cache: "no-store",
      });
      if (!sessionResponse.ok) {
        await supabase.auth.signOut();
        router.replace("/admin/login?denied=1");
        router.refresh();
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setErrorMessage("The sign-in service is unavailable. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!configured) {
    return (
      <p className="border-border bg-surface-raised text-muted mt-6 rounded-xl border p-3 text-sm leading-6">
        Configure both Supabase public environment variables before signing in.
        Administrator accounts must be provisioned privately; public
        registration is not available.
      </p>
    );
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      <div>
        <label
          className="text-foreground mb-1.5 block text-sm font-semibold"
          htmlFor="admin-email"
        >
          Email
        </label>
        <input
          autoComplete="username"
          className="border-border bg-background text-foreground focus-visible:outline-accent min-h-11 w-full rounded-xl border px-3 text-sm outline-offset-2 focus-visible:outline-2"
          id="admin-email"
          onChange={(event) => setEmail(event.target.value)}
          required
          type="email"
          value={email}
        />
      </div>
      <div>
        <label
          className="text-foreground mb-1.5 block text-sm font-semibold"
          htmlFor="admin-password"
        >
          Password
        </label>
        <input
          autoComplete="current-password"
          className="border-border bg-background text-foreground focus-visible:outline-accent min-h-11 w-full rounded-xl border px-3 text-sm outline-offset-2 focus-visible:outline-2"
          id="admin-password"
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
      </div>
      {errorMessage ? (
        <p className="text-error text-sm" role="alert">
          {errorMessage}
        </p>
      ) : null}
      <Button className="w-full" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-muted text-xs leading-5">
        No public registration is available. Contact an existing administrator
        to have an account invited and assigned a role.
      </p>
    </form>
  );
}
