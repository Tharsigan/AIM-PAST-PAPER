import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/admin/auth";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "An administrator role is required." },
      {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  return NextResponse.json(
    { role: admin.role },
    { headers: { "Cache-Control": "no-store" } },
  );
}
