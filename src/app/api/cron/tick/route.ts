import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { tick } from "@/lib/pipeline/tick";

export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${env.cronSecret()}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const results = await tick(adminDb());
  return NextResponse.json({ ok: true, results });
}
