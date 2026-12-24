// Paso 3 — Contenido: Claude redacta el análisis de cada destacado, el resumen del día y borradores de redes.
// Todo queda 'pending' hasta aprobación humana (o auto-aprobación si se activa en ajustes).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export const CONTENT_MODEL = "claude-opus-5-5";

/** Lenguaje prohibido: nunca prometer resultados (juego responsable + protección de marca). */
const BANNED = [
  /apuesta\s+segura/i, /\bsegur[oa]s?\b/i, /\bfija\b/i, /garantizad[oa]/i, /\bsin\s+riesgo\b/i,
  /dinero\s+f[aá]cil/i, /\bno\s+falla\b/i, /\bcandado\b/i, /hazte\s+rico/i, /\b100\s*%/i,
];

export function guardrailFlags(text: string): string[] {
  return BANNED.filter((r) => r.test(text)).map((r) => r.source);
}

export interface PickForContent {
  id: number;
  league: string;
  match: string;
  kickoffLocal: string;
  marketLabel: string;
  selectionLabel: string;
  price: number;
  american: string;
  modelProb: number;
  impliedProb: number;
  edge: number;
  tierLabel: string;
  context: string; // goles esperados, forma, etc.
}

const Output = z.object({
  analyses: z.array(z.object({ pick_id: z.number(), title: z.string(), body: z.string() })),
  daily_summary: z.object({ title: z.string(), body: z.string() }),
  social_posts: z.array(z.object({ channel: z.enum(["tiktok", "instagram", "telegram"]), body: z.string() })),
});
export type ContentOutput = z.infer<typeof Output>;

const SYSTEM = `Eres el analista editorial de "Ludópatas Funcionales", servicio mexicano de picks deportivos ordenados por edge (ventaja estadística medible), no por corazonada.

Voz: español de México, directo, con humor ligero pero serio con los números. Explica con claridad qué significa el edge: la probabilidad estimada por el modelo menos la probabilidad implícita en el momio.

Reglas no negociables (juego responsable):
- Habla siempre en términos de probabilidad y valor esperado. Nunca digas ni insinúes "apuesta segura", "fija", "candado", "garantizado", "sin riesgo", "no falla" ni porcentajes de acierto prometidos.
- Recuerda que incluso un pick con edge positivo pierde con frecuencia; el valor se ve en cientos de apuestas, no en una.
- No inventes datos: usa solo las cifras que se te dan (probabilidades, momios, edge, contexto). Si no hay contexto de lesiones o alineaciones, no lo menciones.
- Nada dirigido a menores. Las publicaciones de redes no revelan la selección completa de los picks de pago: invitan a ver la tabla y mencionan la prueba gratis de 7 días. Incluye "+18 · Juega con responsabilidad" en cada publicación de redes.
- Análisis por pick: 2 a 4 oraciones, máximo 90 palabras. Resumen del día: máximo 140 palabras.`;

export async function generateDailyContent(dateLabel: string, picks: PickForContent[], tableSize: number): Promise<ContentOutput> {
  const client = new Anthropic();
  const payload = picks.map((p) => ({
    pick_id: p.id, liga: p.league, partido: p.match, hora_cdmx: p.kickoffLocal,
    mercado: p.marketLabel, seleccion: p.selectionLabel, momio_decimal: p.price, momio_americano: p.american,
    prob_modelo: `${(p.modelProb * 100).toFixed(1)}%`, prob_implicita: `${(p.impliedProb * 100).toFixed(1)}%`,
    edge: `${(p.edge * 100).toFixed(1)}%`, senal: p.tierLabel, contexto: p.context,
  }));

  const response = await client.beta.messages.parse({
    model: CONTENT_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(Output) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Fecha: ${dateLabel}. La tabla completa de hoy tiene ${tableSize} picks con edge positivo. Estos son los destacados (ordenados por edge):\n\n${JSON.stringify(payload, null, 2)}\n\nRedacta: un análisis por cada pick destacado (usa su pick_id), el resumen del día y 3 publicaciones de redes (una para tiktok, una para instagram y una para el canal público de telegram).`,
      },
    ],
  });

  if (response.stop_reason === "refusal") throw new Error("El modelo declinó generar el contenido del día");
  if (!response.parsed_output) throw new Error(`Salida de IA no válida (stop_reason=${response.stop_reason})`);
  return response.parsed_output;
}
