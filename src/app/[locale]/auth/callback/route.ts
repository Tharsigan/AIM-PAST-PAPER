import { NextResponse } from "next/server";
import { isLocale } from "@/lib/i18n/config";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = url.pathname.split("/")[1];
  const safeLocale = locale && isLocale(locale) ? locale : "en";
  const allowedNext = new Set([
    `/${safeLocale}/dashboard`,
    `/${safeLocale}/reset-password`,
  ]);
  const requestedNext = url.searchParams.get("next");
  const next =
    requestedNext && allowedNext.has(requestedNext)
      ? requestedNext
      : `/${safeLocale}/dashboard`;
  const code = url.searchParams.get("code");

  if (!code || !getSupabaseEnv()) {
    return NextResponse.redirect(
      new URL(`/${safeLocale}/login?authError=1`, url.origin),
    );
  }

  const supabase = await createSupabaseAuthServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Student authentication callback failed.", error);
    return NextResponse.redirect(
      new URL(`/${safeLocale}/login?authError=1`, url.origin),
    );
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
