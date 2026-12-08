// Conector de The Odds API (https://the-odds-api.com) — momios, calendario y marcadores.
// Costo: créditos por mercado × región. BTTS es mercado "adicional": se pide por evento.
import { env } from "@/lib/env";
import type { Market, Selection } from "@/lib/model/odds";

const BASE = "https://api.the-odds-api.com/v4";

export interface OddsEvent {
  id: string;
  sport_key: string;
  commence_time: string;
  home_team: string;
  away_team: string;
  bookmakers?: Array<{
    key: string;
    title: string;
    markets: Array<{ key: string; last_update?: string; outcomes: Array<{ name: string; price: number; point?: number }> }>;
  }>;
}

export interface ScoreEvent {
  id: string;
  commence_time: string;
  completed: boolean;
  home_team: string;
  away_team: string;
  scores: Array<{ name: string; score: string }> | null;
}

export interface Quota {
  remaining: number | null;
  used: number | null;
}

export interface FlatQuote {
  eventId: string;
  book: string;
  market: Market;
  selection: Selection;
  price: number;
  capturedAt: Date;
}

async function get<T>(path: string, params: Record<string, string | undefined>): Promise<{ data: T; quota: Quota }> {
  const key = env.oddsApiKey();
  if (!key) throw new Error("ODDS_API_KEY no configurada");
  const url = new URL(BASE + path);
  url.searchParams.set("apiKey", key);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const quota = {
    remaining: Number(res.headers.get("x-requests-remaining") ?? NaN) || null,
    used: Number(res.headers.get("x-requests-used") ?? NaN) || null,
  };
  if (!res.ok) throw new Error(`The Odds API ${res.status} en ${path}: ${(await res.text()).slice(0, 300)}`);
  return { data: (await res.json()) as T, quota };
}

function bookParams() {
  const bookmakers = env.oddsBookmakers();
  return bookmakers ? { bookmakers } : { regions: env.oddsRegions() };
}

/** Momios ML (+ totales para fútbol) de todos los eventos próximos de una liga. */
export async function fetchOdds(sportKey: string, soccer: boolean) {
  return get<OddsEvent[]>(`/sports/${sportKey}/odds`, {
    ...bookParams(),
    markets: soccer ? "h2h,totals" : "h2h",
    oddsFormat: "decimal",
    dateFormat: "iso",
  });
}

/** BTTS por evento (mercado adicional). */
export async function fetchEventBtts(sportKey: string, eventId: string) {
  return get<OddsEvent>(`/sports/${sportKey}/events/${eventId}/odds`, {
    ...bookParams(),
    markets: "btts",
    oddsFormat: "decimal",
  });
}

export async function fetchScores(sportKey: string, daysFrom = 3) {
  return get<ScoreEvent[]>(`/sports/${sportKey}/scores`, { daysFrom: String(daysFrom), dateFormat: "iso" });
}

/** Snapshot histórico (solo planes pagados) — usado por el backfill para precargar BTTS/Over con momios reales. */
export async function fetchHistoricalOdds(sportKey: string, dateIso: string, markets: string) {
  return get<{ timestamp: string; data: OddsEvent[] }>(`/historical/sports/${sportKey}/odds`, {
    ...bookParams(),
    markets,
    oddsFormat: "decimal",
    date: dateIso,
  });
}

/** Aplana la respuesta a cotizaciones por selección en nuestro vocabulario de mercados. */
export function flattenQuotes(ev: OddsEvent, now = new Date()): FlatQuote[] {
  const out: FlatQuote[] = [];
  for (const b of ev.bookmakers ?? []) {
    for (const m of b.markets) {
      const capturedAt = m.last_update ? new Date(m.last_update) : now;
      for (const o of m.outcomes) {
        let market: Market | null = null;
        let selection: Selection | null = null;
        if (m.key === "h2h") {
          market = "ml";
          selection = o.name === ev.home_team ? "home" : o.name === ev.away_team ? "away" : o.name.toLowerCase() === "draw" ? "draw" : null;
        } else if (m.key === "totals" && o.point === 2.5) {
          market = "ou25";
          selection = o.name.toLowerCase() === "over" ? "over" : o.name.toLowerCase() === "under" ? "under" : null;
        } else if (m.key === "btts") {
          market = "btts";
          selection = o.name.toLowerCase() === "yes" ? "yes" : o.name.toLowerCase() === "no" ? "no" : null;
        }
        if (market && selection && o.price > 1) out.push({ eventId: ev.id, book: b.key, market, selection, price: o.price, capturedAt });
      }
    }
  }
  return out;
}
