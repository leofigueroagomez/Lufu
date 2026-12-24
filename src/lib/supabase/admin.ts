import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

let _admin: SupabaseClient | null = null;

/** Cliente con la llave secreta: bypassa RLS. Solo pipeline, webhooks, consultas de servidor y admin. */
export function adminDb(): SupabaseClient {
  _admin ??= createClient(env.supabaseUrl(), env.supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return _admin;
}
