// Uso: npx tsx scripts/make-admin.ts tu@correo.com   (la persona debe haber entrado al sitio al menos una vez)
import "./_env";
import { adminDb } from "@/lib/supabase/admin";

const email = process.argv[2];
if (!email) throw new Error("Indica el correo");
const { data, error } = await adminDb().from("profiles").update({ is_admin: true }).eq("email", email.toLowerCase()).select("id");
if (error) throw error;
console.log(data?.length ? `✔ ${email} ahora es admin` : `No existe un perfil con ${email}: entra primero al sitio con ese correo.`);
