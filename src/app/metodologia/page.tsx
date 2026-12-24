import type { Metadata } from "next";
import Link from "next/link";
import { TIER_THRESHOLDS } from "@/lib/model/odds";

export const metadata: Metadata = {
  title: "Metodología: cómo calculamos el edge",
  description: "Modelo de goles esperados Dixon-Coles, probabilidad implícita, edge, señales, CLV y cómo registramos cada pick. Sin cajas negras.",
  alternates: { canonical: "/metodologia" },
};

export default function Metodologia() {
  return (
    <article className="container-lf prose-lf max-w-3xl py-12">
      <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-700">Metodología</p>
      <h1 className="mt-1 text-3xl font-extrabold text-brand-900">Cómo calculamos el edge</h1>
      <p>Cada pick nace de una comparación medible: la probabilidad que estima el modelo frente a la probabilidad implícita en el momio. La diferencia es el edge, y ese número —no una opinión— decide el orden en la tabla.</p>

      <h2>1. Un motor de goles esperados</h2>
      <p>Para Liga MX usamos un modelo de Poisson con la corrección de Dixon-Coles para marcadores bajos. Estima la fuerza ofensiva y defensiva de cada equipo y la ventaja de local, dando más peso a los partidos recientes. Con eso obtenemos la distribución completa de marcadores de cada partido, de donde salen:</p>
      <ul>
        <li><b>ML (1X2):</b> probabilidad de que gane cada lado o empaten.</li>
        <li><b>Over/Under 2.5:</b> probabilidad de 3 o más goles.</li>
        <li><b>Ambos anotan (BTTS):</b> probabilidad de que los dos equipos marquen.</li>
      </ul>
      <p>Por eso los tres mercados salen del mismo modelo, con calidad comparable. Liga MX y Liga MX Femenil se modelan por separado: cada una con su propio histórico.</p>

      <h2>2. Probabilidad implícita y edge</h2>
      <p>Un momio decimal de 2.10 implica 1 / 2.10 = 47.6%. Si nuestro modelo estima 54%, el edge es +6.4%. Combinamos la estimación del modelo con el consenso del mercado (sin margen de la casa) para no confundir ruido con valor; un edge extremo se marca como anomalía y se revisa antes de destacarlo.</p>

      <h2>3. Señales</h2>
      <ul>
        <li><b>Señal máxima:</b> edge ≥ {TIER_THRESHOLDS.max * 100}%</li>
        <li><b>Señal alta:</b> edge ≥ {TIER_THRESHOLDS.high * 100}%</li>
        <li><b>Señal media:</b> edge ≥ {TIER_THRESHOLDS.medium * 100}%</li>
        <li><b>Visible, sin alerta:</b> edge positivo menor</li>
      </ul>
      <p>Destacamos los 5 a 8 picks de mayor edge del día (máximo dos por partido). El resto queda en la tabla completa. Publicar todo con la misma fuerza destruiría el ranking.</p>

      <h2>4. Registro y CLV</h2>
      <p>Cada pick queda registrado a las 10:00 (hora del centro) o 2 horas antes del partido, con el momio de ese momento. Al inicio del partido capturamos el momio de cierre. El <b>CLV</b> (closing line value) mide si tomamos un mejor precio que el cierre: es el mejor indicador, a corto plazo, de que un modelo le gana al mercado.</p>
      <p>El ROI se calcula con stake plano de 1 unidad por pick. Nada se borra. Consulta el <Link href="/historial">historial completo</Link>.</p>

      <h2>5. Lo que no hacemos</h2>
      <ul>
        <li>No prometemos ganancias ni “apuestas seguras”.</li>
        <li>No ocultamos picks perdedores.</li>
        <li>No publicamos props de jugadores hasta tener datos validados.</li>
      </ul>
    </article>
  );
}
