import { NextResponse, type NextRequest } from "next/server";
import { adminDb } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { runJob, type JobName } from "@/lib/pipeline/tick";

export const maxDuration = 300;
const JOBS: JobName[] = ["ingest", "model", "lock", "closing", "settle", "content", "alerts", "health"];

/** Ejecuta un paso suelto (depuración o reintento manual). ?force=1 ignora la cadencia de momios. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ job: string }> }) {
  if (req.headers.get("authorization") !== `Bearer ${env.cronSecret()}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { job } = await ctx.params;
  if (!JOBS.includes(job as JobName)) return NextResponse.json({ error: "job desconocido" }, { status: 404 });
  const result = await runJob(adminDb(), job as JobName, new Date(), { force: req.nextUrl.searchParams.get("force") === "1" });
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
