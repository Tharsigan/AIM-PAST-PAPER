export type SupabasePublicConfig = {
  url: string;
  publishableKey: string;
};

export function getSupabaseEnv(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url && !publishableKey) {
    return null;
  }

  if (!url || !publishableKey) {
    throw new Error(
      "Set both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch (error) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must be a valid URL.", {
      cause: error,
    });
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost") {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must use HTTPS except for localhost development.",
    );
  }

  return { url, publishableKey };
}
