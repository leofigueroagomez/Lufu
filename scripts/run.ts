// Uso: npx tsx scripts/run.ts tick | ingest | model | lock | closing | settle | content | alerts | health [--force]
import "./_env";
import { adminDb } from "@/lib/supabase/admin";
import { runJob, tick, type JobName } from "@/lib/pipeline/tick";

const job = process.argv[2] ?? "tick";
const db = adminDb();
const out = job === "tick" ? await tick(db) : await runJob(db, job as JobName, new Date(), { force: process.argv.includes("--force") });
console.log(JSON.stringify(out, null, 2));
