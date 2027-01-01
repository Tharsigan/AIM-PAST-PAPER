import { NextResponse } from "next/server";
import { getCurrentAdmin, requireAdminPermission } from "./auth";
import type { AdminPermission } from "./authorization";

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

export function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
