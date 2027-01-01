"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AdminSignOut() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function signOut() {
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const { error } = await createSupabaseBrowserClient().auth.signOut();
      if (error) {
        setErrorMessage("Sign out failed. Try again.");
        return;
      }

      router.replace("/admin/login");
      router.refresh();
    } catch {
      setErrorMessage("Sign out failed. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <button
        className="text-muted hover:bg-surface-raised hover:text-foreground focus-visible:outline-accent inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
        disabled={isSubmitting}
        onClick={signOut}
        type="button"
      >
        <LogOut aria-hidden="true" size={16} />
        {isSubmitting ? "Signing out…" : "Sign out"}
      </button>
      {errorMessage ? (
        <p className="text-error mt-2 text-xs" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
