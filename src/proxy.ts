import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/lib/i18n/config";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const locale = pathname.split("/")[1] ?? "";
  const isProtectedStudentRoute =
    isLocale(locale) &&
    (pathname.startsWith(`/${locale}/dashboard`) ||
      pathname.startsWith(`/${locale}/exam/`));
  const config = getSupabaseEnv();
  if (!config) {
    if (isProtectedStudentRoute) {
      return NextResponse.redirect(
        new URL(`/${locale}/login`, request.nextUrl.origin),
      );
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    config.url,
    config.publishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const { data, error } = await supabase.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") {
    console.error("Supabase admin session refresh failed.", error);
  }
  if (isProtectedStudentRoute && (!data.user || error)) {
    return NextResponse.redirect(
      new URL(`/${locale}/login`, request.nextUrl.origin),
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    "/:locale/dashboard/:path*",
    "/:locale/exam/:path*",
  ],
};
