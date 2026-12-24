export const FAQ: Array<[string, string]> = [
  ["¿Qué es el edge?", "Es la diferencia entre la probabilidad que estima nuestro modelo y la probabilidad implícita en el momio. Si el modelo dice 55% y el momio implica 48%, el edge es +7%. Un edge positivo sostenido es lo único que, a la larga, hace rentable apostar."],
  ["¿Garantizan ganancias?", "No. Nadie puede. Un pick con edge positivo pierde muchas veces; el valor aparece en cientos de apuestas, no en una. Por eso publicamos todo el historial, incluyendo los días malos, y medimos el CLV."],
  ["¿Qué es el CLV y por qué importa?", "Closing Line Value: compara el momio que publicamos contra el momio de cierre. Si consistentemente tomamos mejores precios que el cierre, el modelo le está ganando al mercado aunque una racha corta salga mal."],
  ["¿Qué ligas y mercados cubren?", "Liga MX de primera división. Mercados: ML (1X2), Over/Under 2.5 y Ambos Anotan (BTTS). Liga MX Femenil se suma en cuanto tengamos una fuente de momios confiable. Los props de jugadores llegan en una fase posterior, solo cuando tengamos datos validados."],
  ["¿Cuánto cuesta y cómo cancelo?", "Un solo plan mensual con 7 días de prueba. Cancelas en un clic desde tu cuenta, sin llamadas ni correos. Si cancelas durante la prueba no se te cobra."],
  ["¿En qué casas de apuestas aplican los momios?", "Comparamos varias casas y mostramos el mejor momio disponible. Si tu casa paga menos, el edge real es menor: revisa siempre el momio antes de apostar."],
  ["¿Ustedes reciben apuestas?", "No. Somos un servicio de información y análisis. No aceptamos apuestas ni tenemos acuerdos con casas en el lanzamiento."],
];

export function faqJsonLd(items: Array<[string, string]>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}

export function FaqList({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="mt-8 divide-y divide-brand-100 rounded-2xl border border-brand-100">
      {items.map(([q, a]) => (
        <details key={q} className="group p-5">
          <summary className="cursor-pointer list-none font-bold marker:hidden">
            <span className="mr-2 text-brand-600 group-open:rotate-45 inline-block transition">+</span>{q}
          </summary>
          <p className="mt-3 text-sm leading-relaxed text-muted">{a}</p>
        </details>
      ))}
    </div>
  );
}
