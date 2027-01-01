import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import {
  hasAdminPermission,
  isAdminRole,
  type AdminPermission,
  type AdminRole,
} from "./authorization";
import { createSupabaseAuthServerClient } from "@/lib/supabase/auth-server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export type AdminIdentity = {
  userId: string;
  email: string | null;
  role: AdminRole;
};

const getAdminIdentity = cache(async (): Promise<AdminIdentity | null> => {
  if (!getSupabaseEnv()) {
    return null;
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) {
    if (userError.name === "AuthSessionMissingError") {
      return null;
    }
    throw new Error("Could not verify the administrator session.", {
      cause: userError,
    });
  }
  if (!userData.user) {
    return null;
  }

  const { data: membership, error: membershipError } = await supabase
    .from("admin_memberships")
    .select("role")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (membershipError) {
    throw new Error("Could not load the administrator role.", {
      cause: membershipError,
    });
  }
  if (!membership || !isAdminUser(userData.user, membership.role)) {
    return null;
  }

  return {
    userId: userData.user.id,
    email: userData.user.email ?? null,
    role: membership.role,
  };
});

function isAdminUser(user: User, role: string): role is AdminRole {
  return Boolean(user.id) && isAdminRole(role);
}

export async function getCurrentAdmin() {
  return getAdminIdentity();
}

export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }
  return admin;
}

export async function requireAdminPermission(
  permission: AdminPermission,
): Promise<AdminIdentity | null> {
  const admin = await getCurrentAdmin();
  return admin && hasAdminPermission(admin.role, permission) ? admin : null;
}
