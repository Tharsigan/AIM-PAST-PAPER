import { NextResponse } from "next/server";

export async function readJsonBody(request: Request) {
  try {
    return { body: (await request.json()) as unknown };
  } catch {
    return {
      response: NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400 },
      ),
    };
  }
}

export function respondToDatabaseError(
  error: { code?: string; message: string },
  fallbackMessage: string,
) {
  console.error(fallbackMessage, error);
  const statusByCode: Record<string, number> = {
    "42501": 403,
    "23505": 409,
    "23503": 400,
    "23514": 400,
    "22P02": 400,
    "22023": 400,
    P0002: 404,
    "55000": 409,
  };
  const status = error.code ? (statusByCode[error.code] ?? 500) : 500;
  return NextResponse.json(
    {
      error: status === 500 ? fallbackMessage : error.message,
    },
    { status },
  );
}

export function validationError(
  issues: Array<{ message: string; path: PropertyKey[] }>,
) {
  return NextResponse.json(
    {
      error: "Submitted content is invalid.",
      issues: issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    },
    { status: 400 },
  );
}
