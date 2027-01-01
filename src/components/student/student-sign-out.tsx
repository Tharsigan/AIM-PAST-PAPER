"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { getMessages } from "@/lib/i18n/messages";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function StudentSignOut({
  locale,
  messages,
}: {
  locale: Locale;
  messages: ReturnType<typeof getMessages>;
}) {
  const router = useRouter();
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    const { error: signOutError } =
      await createSupabaseBrowserClient().auth.signOut();
    if (signOutError) {
      setError(messages.student.authError);
      return;
    }
    router.replace(`/${locale}`);
    router.refresh();
  }

  return (
    <div>
      <Button onClick={signOut} type="button" variant="outline">
        {messages.student.signOut}
      </Button>
      {error ? (
        <p className="text-error mt-2 text-xs" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
