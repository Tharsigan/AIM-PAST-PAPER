import { NextResponse } from "next/server";
import { getCurrentAdmin, requireAdminPermission } from "./auth";
import type { AdminPermission } from "./authorization";
import { hasSameOrigin } from "@/lib/supabase/request-origin";

export { hasSameOrigin };

export async function authorizeAdminApi(
  permission: AdminPermission,
): Promise<
  | { admin: NonNullable<Awaited<ReturnType<typeof getCurrentAdmin>>> }
  | { response: NextResponse }
> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return {
      response: NextResponse.json(
        { error: "Authentication is required." },
        { status: 401 },
      ),
    };
  }

  const permitted = await requireAdminPermission(permission);
  if (!permitted) {
    return {
      response: NextResponse.json(
        { error: "You do not have permission to perform this action." },
        { status: 403 },
      ),
    };
  }

  return { admin };
}
