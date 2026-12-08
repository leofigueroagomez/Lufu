// Catálogo de equipos: fuente de verdad para nombres canónicos y alias de cada proveedor.
// Si un proveedor usa un nombre nuevo, el pipeline lo reporta en pipeline_runs y basta con
// agregar el alias aquí y correr `npm run db:seed-teams`.

export type LeagueId = "ligamx" | "nfl";

export interface TeamDef {
  name: string;
  short: string;
  slug: string;
  aliases: string[];
}

export const LIGA_MX_TEAMS: TeamDef[] = [
  { name: "América", short: "AME", slug: "america", aliases: ["Club America", "America", "Club América", "CF America"] },
  { name: "Atlas", short: "ATS", slug: "atlas", aliases: ["Atlas", "Atlas FC"] },
  { name: "Atlético de San Luis", short: "ASL", slug: "atletico-san-luis", aliases: ["Atl. San Luis", "Atletico San Luis", "Atlético San Luis", "San Luis"] },
  { name: "Atlante", short: "ATL", slug: "atlante", aliases: ["Atlante", "Atlante FC"] },
  { name: "Cruz Azul", short: "CAZ", slug: "cruz-azul", aliases: ["Cruz Azul", "CD Cruz Azul"] },
  { name: "Chivas", short: "GDL", slug: "chivas", aliases: ["Guadalajara Chivas", "Guadalajara", "Chivas", "CD Guadalajara", "Chivas Guadalajara"] },
  { name: "FC Juárez", short: "JUA", slug: "juarez", aliases: ["Juarez", "FC Juarez", "FC Juárez", "Bravos de Juarez"] },
  { name: "León", short: "LEO", slug: "leon", aliases: ["Club Leon", "Leon", "León", "Club León"] },
  { name: "Mazatlán FC", short: "MAZ", slug: "mazatlan", aliases: ["Mazatlan FC", "Mazatlan", "Mazatlán FC", "Mazatlán"] },
  { name: "Monterrey", short: "MTY", slug: "monterrey", aliases: ["Monterrey", "CF Monterrey", "Rayados"] },
  { name: "Necaxa", short: "NEC", slug: "necaxa", aliases: ["Necaxa", "Club Necaxa"] },
  { name: "Pachuca", short: "PAC", slug: "pachuca", aliases: ["Pachuca", "CF Pachuca"] },
  { name: "Puebla", short: "PUE", slug: "puebla", aliases: ["Puebla", "Club Puebla"] },
  { name: "Pumas", short: "PUM", slug: "pumas", aliases: ["UNAM Pumas", "Pumas UNAM", "Pumas", "Club Universidad Nacional"] },
  { name: "Querétaro", short: "QRO", slug: "queretaro", aliases: ["Queretaro", "Querétaro", "Queretaro FC", "Gallos Blancos"] },
  { name: "Santos Laguna", short: "SAN", slug: "santos-laguna", aliases: ["Santos Laguna", "Santos"] },
  { name: "Tigres", short: "TIG", slug: "tigres", aliases: ["Tigres UANL", "Tigres", "UANL Tigres"] },
  { name: "Tijuana", short: "TIJ", slug: "tijuana", aliases: ["Club Tijuana", "Tijuana", "Xolos", "Club Tijuana Xoloitzcuintles"] },
  { name: "Toluca", short: "TOL", slug: "toluca", aliases: ["Toluca", "Deportivo Toluca"] },
  // Equipos que aparecen en históricos (necesarios para el modelo con decaimiento temporal)
  { name: "Veracruz", short: "VER", slug: "veracruz", aliases: ["Veracruz"] },
  { name: "Lobos BUAP", short: "LOB", slug: "lobos-buap", aliases: ["Lobos BUAP"] },
  { name: "Morelia", short: "MOR", slug: "morelia", aliases: ["Morelia", "Monarcas Morelia"] },
  { name: "Chiapas", short: "CHI", slug: "chiapas", aliases: ["Chiapas", "Jaguares de Chiapas"] },
  { name: "Leones Negros", short: "UDG", slug: "leones-negros", aliases: ["U. de G.", "Leones Negros"] },
  { name: "Dorados", short: "DOR", slug: "dorados", aliases: ["Dorados de Sinaloa", "Dorados"] },
  { name: "Zacatepec", short: "ZAC", slug: "zacatepec", aliases: ["Zacatepec"] },
];

const NFL: Array<[string, string, string[]]> = [
  ["ARI", "Arizona Cardinals", []], ["ATL", "Atlanta Falcons", []], ["BAL", "Baltimore Ravens", []],
  ["BUF", "Buffalo Bills", []], ["CAR", "Carolina Panthers", []], ["CHI", "Chicago Bears", []],
  ["CIN", "Cincinnati Bengals", []], ["CLE", "Cleveland Browns", []], ["DAL", "Dallas Cowboys", []],
  ["DEN", "Denver Broncos", []], ["DET", "Detroit Lions", []], ["GB", "Green Bay Packers", []],
  ["HOU", "Houston Texans", []], ["IND", "Indianapolis Colts", []], ["JAX", "Jacksonville Jaguars", []],
  ["KC", "Kansas City Chiefs", []], ["LV", "Las Vegas Raiders", ["OAK", "Oakland Raiders"]],
  ["LAC", "Los Angeles Chargers", ["SD", "San Diego Chargers"]], ["LA", "Los Angeles Rams", ["LAR", "STL", "St. Louis Rams"]],
  ["MIA", "Miami Dolphins", []], ["MIN", "Minnesota Vikings", []], ["NE", "New England Patriots", []],
  ["NO", "New Orleans Saints", []], ["NYG", "New York Giants", []], ["NYJ", "New York Jets", []],
  ["PHI", "Philadelphia Eagles", []], ["PIT", "Pittsburgh Steelers", []], ["SF", "San Francisco 49ers", []],
  ["SEA", "Seattle Seahawks", []], ["TB", "Tampa Bay Buccaneers", []], ["TEN", "Tennessee Titans", []],
  ["WAS", "Washington Commanders", ["Washington Football Team", "Washington Redskins"]],
];

export const NFL_TEAMS: TeamDef[] = NFL.map(([abbr, name, extra]) => ({
  name,
  short: abbr,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  aliases: [abbr, name, ...extra],
}));

export const TEAMS: Record<LeagueId, TeamDef[]> = { ligamx: LIGA_MX_TEAMS, nfl: NFL_TEAMS };

const STOP = new Set(["club", "cf", "fc", "cd", "de", "la", "el", "deportivo"]);

export function normalizeTeamName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((t) => t && !STOP.has(t))
    .join(" ");
}

/** Resuelve un nombre de proveedor al slug canónico. Exacto por alias normalizado, luego por tokens. */
export function resolveTeamSlug(league: LeagueId, providerName: string): string | null {
  const target = normalizeTeamName(providerName);
  const teams = TEAMS[league];
  for (const t of teams) {
    if (t.aliases.some((a) => normalizeTeamName(a) === target) || normalizeTeamName(t.name) === target) return t.slug;
  }
  // Coincidencia por tokens: todos los tokens de algún alias contenidos en el nombre del proveedor
  const tokens = new Set(target.split(" "));
  let best: { slug: string; score: number } | null = null;
  for (const t of teams) {
    for (const a of [t.name, ...t.aliases]) {
      const at = normalizeTeamName(a).split(" ").filter(Boolean);
      if (at.length && at.every((x) => tokens.has(x))) {
        const score = at.join("").length;
        if (!best || score > best.score) best = { slug: t.slug, score };
      }
    }
  }
  return best?.slug ?? null;
}
