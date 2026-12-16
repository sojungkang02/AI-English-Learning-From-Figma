import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The handler initializes SQLite. Build workers must not open the runtime database.
export async function GET(request: NextRequest) {
  const { handle } = await import("./handler");
  return handle(request);
}

export const POST = GET;
