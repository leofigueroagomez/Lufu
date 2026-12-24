// Fuente histórica gratuita para entrenar el modelo y precargar historial:
//  - football-data.co.uk (Liga MX varonil, con momios de cierre 1X2). No hay equivalente gratuito para la femenil.

export const FOOTBALL_DATA_MEX_URL = "https://www.football-data.co.uk/new/MEX.csv";

export interface HistSoccerRow {
  sourceKey: string;
  season: string;
  date: Date;
  home: string;
  away: string;
  homeGoals: number | null;
  awayGoals: number | null;
  closing: { book: string; home: number; draw: number; away: number }[];
}

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/^﻿/, "").trim().split(/\r?\n/);
  const head = lines[0].split(",");
  return lines.slice(1).map((l) => {
    const cells = l.split(",");
    const row: Record<string, string> = {};
    head.forEach((h, i) => h && (row[h] = cells[i] ?? ""));
    return row;
  });
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Descarga fallida ${url}: ${res.status}`);
  return res.text();
}

const num = (s: string | undefined) => (s && s.trim() !== "" && Number.isFinite(+s) ? +s : null);

export function parseFootballDataMex(text: string): HistSoccerRow[] {
  return parseCsv(text)
    .filter((r) => r.Date && r.Home && r.Away)
    .map((r) => {
      const [d, m, y] = r.Date.split("/");
      const time = /^\d{2}:\d{2}$/.test(r.Time ?? "") ? r.Time : "12:00";
      // football-data publica la hora en horario de Reino Unido; aproximamos a UTC
      const date = new Date(`${y.length === 2 ? "20" + y : y}-${m}-${d}T${time}:00Z`);
      const closing: HistSoccerRow["closing"] = [];
      for (const [book, p] of [["pinnacle_close", "PSC"], ["max_close", "MaxC"], ["avg_close", "AvgC"], ["bet365_close", "B365C"]] as const) {
        const h = num(r[`${p}H`]), dr = num(r[`${p}D`]), a = num(r[`${p}A`]);
        if (h && dr && a && h > 1 && dr > 1 && a > 1) closing.push({ book, home: h, draw: dr, away: a });
      }
      return {
        sourceKey: `fd:${r.Season}:${r.Date}:${r.Home}:${r.Away}`,
        season: r.Season,
        date,
        home: r.Home,
        away: r.Away,
        homeGoals: num(r.HG),
        awayGoals: num(r.AG),
        closing,
      };
    });
}

export async function loadLigaMxHistory() {
  return parseFootballDataMex(await fetchText(FOOTBALL_DATA_MEX_URL));
}

