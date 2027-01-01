import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export type StudentIdentity = {
  userId: string;
  email: string | null;
};

export async function getCurrentStudent(): Promise<StudentIdentity | null> {
  if (!getSupabaseEnv()) {
    return null;
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    if (error.name === "AuthSessionMissingError") {
      return null;
    }
    throw new Error("Could not verify the student session.", { cause: error });
  }
  if (!data.user) {
    return null;
  }

  return {
    userId: data.user.id,
    email: data.user.email ?? null,
  };
}

export async function requireStudent(locale: string) {
  const student = await getCurrentStudent();
  if (!student) {
    redirect(`/${locale}/login`);
  }
  return student;
}
