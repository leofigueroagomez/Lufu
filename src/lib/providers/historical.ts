// Fuentes históricas gratuitas para entrenar el modelo y precargar historial:
//  - football-data.co.uk (Liga MX, con momios de cierre 1X2)
//  - nflverse (NFL, con moneylines)
import { americanToDecimal } from "@/lib/model/odds";

export const FOOTBALL_DATA_MEX_URL = "https://www.football-data.co.uk/new/MEX.csv";
export const NFLVERSE_GAMES_URL = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv";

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

export interface HistNflRow {
  sourceKey: string;
  season: number;
  gameType: string;
  date: Date;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  homeMl: number | null; // decimal
  awayMl: number | null;
  neutral: boolean;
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

export function parseNflverseGames(text: string): HistNflRow[] {
  return parseCsv(text).map((r) => {
    const hm = num(r.home_moneyline), am = num(r.away_moneyline);
    const time = /^\d{2}:\d{2}$/.test(r.gametime ?? "") ? r.gametime : "13:00";
    return {
      sourceKey: `nflverse:${r.game_id}`,
      season: Number(r.season),
      gameType: r.game_type,
      // gametime está en hora del Este (ET): +05:00 aprox. a UTC
      date: new Date(`${r.gameday}T${time}:00-05:00`),
      home: r.home_team,
      away: r.away_team,
      homeScore: num(r.home_score),
      awayScore: num(r.away_score),
      homeMl: hm ? americanToDecimal(hm) : null,
      awayMl: am ? americanToDecimal(am) : null,
      neutral: r.location === "Neutral",
    };
  });
}

export async function loadLigaMxHistory() {
  return parseFootballDataMex(await fetchText(FOOTBALL_DATA_MEX_URL));
}

export async function loadNflHistory() {
  return parseNflverseGames(await fetchText(NFLVERSE_GAMES_URL));
}
