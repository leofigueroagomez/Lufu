import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/supabase/admin";
import { fmtKickoff, LEAGUE_LABEL } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Pronósticos Liga MX y NFL",
  description: "Pronósticos de cada partido de Liga MX y NFL con probabilidades de nuestro modelo de goles esperados. ML, Over 2.5 y Ambos Anotan.",
  alternates: { canonical: "/pronosticos" },
};

export default async function Pronosticos() {
  const { data } = await adminDb()
    .from("matches")
    .select("slug, kickoff, league_id, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name)")
    .eq("status", "scheduled")
    .gt("kickoff", new Date().toISOString())
    .order("kickoff")
    .limit(60)
    .then((r) => r, () => ({ data: [] as never[] }));
  const rows = (data ?? []) as unknown as Array<{ slug: string; kickoff: string; league_id: string; home: { name: string }; away: { name: string } }>;
  return (
    <div className="container-lf py-12">
      <h1 className="text-3xl font-extrabold text-brand-900">Pronósticos de los próximos partidos</h1>
      <p className="mt-2 text-muted">Probabilidades del modelo para cada partido. El edge contra el momio y el ranking completo están en la tabla diaria.</p>
      <ul className="mt-8 divide-y divide-brand-100 rounded-2xl border border-brand-100">
        {rows.length === 0 && <li className="p-5 text-muted">Pronto publicaremos los partidos de la próxima jornada.</li>}
        {rows.map((m) => (
          <li key={m.slug}>
            <Link href={`/pronosticos/${m.slug}`} className="flex items-center justify-between p-4 hover:bg-brand-50">
              <span className="font-semibold">{m.home.name} vs {m.away.name}</span>
              <span className="text-sm text-muted">{LEAGUE_LABEL[m.league_id]} · {fmtKickoff(m.kickoff)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
