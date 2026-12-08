import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminDb } from "@/lib/supabase/admin";
import { getOrFitModel, probsFor } from "@/lib/pipeline/model";
import { fmtKickoff, fmtPct, LEAGUE_LABEL } from "@/lib/labels";
import type { LeagueId } from "@/lib/catalog";
import { getSession } from "@/lib/auth";

interface MatchPage {
  id: number; slug: string; kickoff: string; league_id: LeagueId; season: string | null; status: string;
  home_score: number | null; away_score: number | null; home_team_id: number; away_team_id: number;
  home: { name: string }; away: { name: string };
}

async function load(slug: string): Promise<MatchPage | null> {
  const { data } = await adminDb()
    .from("matches")
    .select("id, slug, kickoff, league_id, season, status, home_score, away_score, home_team_id, away_team_id, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name)")
    .eq("slug", slug)
    .maybeSingle();
  return data as unknown as MatchPage | null;
}

export async function generateMetadata({ params }: PageProps<"/pronosticos/[slug]">): Promise<Metadata> {
  const m = await load((await params).slug).catch(() => null);
  if (!m) return { title: "Pronóstico" };
  const t = `Pronóstico ${m.home.name} vs ${m.away.name}`;
  return {
    title: t,
    description: `${t} (${LEAGUE_LABEL[m.league_id]}, ${fmtKickoff(m.kickoff)}): probabilidades del modelo para ML${m.league_id === "ligamx" ? ", Over 2.5 y Ambos Anotan" : ""}.`,
    alternates: { canonical: `/pronosticos/${m.slug}` },
  };
}

export default async function Page({ params }: PageProps<"/pronosticos/[slug]">) {
  const m = await load((await params).slug);
  if (!m) notFound();
  const { isSubscriber } = await getSession();
  let probs: Record<string, number> | null = null;
  try {
    const model = await getOrFitModel(adminDb(), m.league_id);
    probs = probsFor(m.league_id, model.params, m.home_team_id, m.away_team_id, Number(m.season) || new Date(m.kickoff).getUTCFullYear()) as Record<string, number>;
  } catch { /* modelo aún sin datos */ }
  const soccer = m.league_id === "ligamx";
  const eventLd = {
    "@context": "https://schema.org", "@type": "SportsEvent",
    name: `${m.home.name} vs ${m.away.name}`, startDate: m.kickoff, sport: soccer ? "Soccer" : "American Football",
    homeTeam: { "@type": "SportsTeam", name: m.home.name }, awayTeam: { "@type": "SportsTeam", name: m.away.name },
    eventStatus: "https://schema.org/EventScheduled",
    location: { "@type": "Place", name: m.home.name },
  };

  return (
    <div className="container-lf max-w-3xl py-12">
      <p className="text-sm text-muted"><Link href="/pronosticos" className="underline">Pronósticos</Link> · {LEAGUE_LABEL[m.league_id]}</p>
      <h1 className="mt-2 text-3xl font-extrabold text-brand-900">Pronóstico {m.home.name} vs {m.away.name}</h1>
      <p className="mt-1 text-muted">{fmtKickoff(m.kickoff)} (hora del centro de México){m.status === "final" && ` · Final: ${m.home_score}-${m.away_score}`}</p>

      {probs ? (
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <div className="card p-5"><p className="text-xs font-bold uppercase text-muted">Gana {m.home.name}</p><p className="mt-1 text-3xl font-extrabold text-brand-900">{fmtPct(probs["ml:home"], 0)}</p></div>
          {soccer && <div className="card p-5"><p className="text-xs font-bold uppercase text-muted">Empate</p><p className="mt-1 text-3xl font-extrabold text-brand-900">{fmtPct(probs["ml:draw"], 0)}</p></div>}
          <div className="card p-5"><p className="text-xs font-bold uppercase text-muted">Gana {m.away.name}</p><p className="mt-1 text-3xl font-extrabold text-brand-900">{fmtPct(probs["ml:away"], 0)}</p></div>
          {soccer && (
            <div className="card relative overflow-hidden p-5 sm:col-span-3">
              <p className="text-xs font-bold uppercase text-muted">Over 2.5 · Ambos anotan · Edge contra el momio</p>
              {isSubscriber ? (
                <p className="mt-2 text-lg">Over 2.5: <b>{fmtPct(probs["ou25:over"], 1)}</b> · Ambos anotan: <b>{fmtPct(probs["btts:yes"], 1)}</b>. El edge de cada selección está en la <Link href="/hoy" className="underline">tabla de hoy</Link>.</p>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  <span className="select-none text-lg blur-sm">Over 2.5: ••.•% · Ambos anotan: ••.•%</span>
                  <Link href="/precios" className="btn-primary !py-1.5 text-sm">Desbloquear · 7 días gratis</Link>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="card mt-8 p-6 text-muted">Las probabilidades de este partido se publican cuando el modelo tiene datos suficientes.</p>
      )}

      <div className="prose-lf mt-10">
        <h2>Cómo leer este pronóstico</h2>
        <p>Estas son probabilidades de nuestro modelo, no certezas. Para saber si conviene apostar, hay que compararlas con el momio: si la probabilidad del modelo es mayor que la implícita en el momio, hay edge. Eso es exactamente lo que ordena nuestra <Link href="/hoy">tabla diaria</Link>.</p>
        <p>+18 · Juega con responsabilidad.</p>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(eventLd) }} />
    </div>
  );
}
