import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { adminDb } from "@/lib/supabase/admin";

const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = ["", "/hoy", "/historial", "/precios", "/metodologia", "/pronosticos", "/juego-responsable", "/legal/terminos", "/legal/privacidad"].map((p) => ({
    url: `${base}${p}`, lastModified: now, changeFrequency: p === "/hoy" ? "daily" : "weekly", priority: p === "" ? 1 : 0.7,
  }));
  try {
    const { data } = await adminDb()
      .from("matches")
      .select("slug, updated_at")
      .gte("kickoff", new Date(now.getTime() - 60 * 86400_000).toISOString())
      .order("kickoff", { ascending: false })
      .limit(1000);
    return fixed.concat((data ?? []).map((m) => ({ url: `${base}/pronosticos/${m.slug}`, lastModified: new Date(m.updated_at), changeFrequency: "daily", priority: 0.6 })));
  } catch {
    return fixed;
  }
}
