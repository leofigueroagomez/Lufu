import "./_env";
import { adminDb } from "@/lib/supabase/admin";
import { seedTeams } from "@/lib/pipeline/db";

await seedTeams(adminDb());
console.log("Equipos sincronizados ✔");
