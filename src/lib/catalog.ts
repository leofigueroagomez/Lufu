// Catálogo de equipos: fuente de verdad para nombres canónicos y alias de cada proveedor.
// Si un proveedor usa un nombre nuevo, el pipeline lo reporta en pipeline_runs y basta con
// agregar el alias aquí y correr `npm run db:seed-teams`.

export type LeagueId = "ligamx" | "ligamx_femenil";

/** Ligas activas. Solo primera división. */
export const LEAGUES: LeagueId[] = ["ligamx", "ligamx_femenil"];

/** Llave de The Odds API por liga. null = sin fuente de momios: la liga no genera picks hasta tener una. */
export const ODDS_SPORT_KEY: Record<LeagueId, string | null> = {
  ligamx: "soccer_mexico_ligamx",
  ligamx_femenil: null, // The Odds API no cubre Liga MX Femenil (dic 2026)
};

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

/** Liga MX Femenil: los mismos clubes de primera división (sin Atlante ni equipos históricos). */
const FEMENIL_CLUBS = ["america", "atlas", "atletico-san-luis", "cruz-azul", "chivas", "juarez", "leon", "mazatlan", "monterrey", "necaxa", "pachuca", "puebla", "pumas", "queretaro", "santos-laguna", "tigres", "tijuana", "toluca"];
export const LIGA_MX_FEMENIL_TEAMS: TeamDef[] = LIGA_MX_TEAMS.filter((t) => FEMENIL_CLUBS.includes(t.slug));

export const TEAMS: Record<LeagueId, TeamDef[]> = { ligamx: LIGA_MX_TEAMS, ligamx_femenil: LIGA_MX_FEMENIL_TEAMS };

// "femenil", "women", "w"… se ignoran: los proveedores los agregan al nombre del club en la liga femenil.
const STOP = new Set(["club", "cf", "fc", "cd", "de", "la", "el", "deportivo", "femenil", "femenino", "fem", "women", "womens", "w"]);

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
