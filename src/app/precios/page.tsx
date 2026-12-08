import type { Metadata } from "next";
import { PriceCard } from "@/components/pricing";
import { FAQ, FaqList } from "@/components/faq";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Precio y prueba gratis",
  description: "Un solo plan mensual con 7 días de prueba gratis. Ranking diario por edge de Liga MX y NFL, historial con CLV, alertas y tracker.",
  alternates: { canonical: "/precios" },
};

export default async function Precios({ searchParams }: PageProps<"/precios">) {
  const sp = await searchParams;
  const promo = typeof sp.promo === "string" ? sp.promo : undefined;
  const price = Number(process.env.NEXT_PUBLIC_PRICE_MXN ?? 249);
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${SITE.name} — Suscripción mensual`,
    description: SITE.description,
    brand: { "@type": "Brand", name: SITE.name },
    offers: { "@type": "Offer", price, priceCurrency: "MXN", availability: "https://schema.org/InStock", url: "/precios" },
  };
  return (
    <div className="container-lf py-16">
      {sp.cancelado && <p className="mb-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">No se completó el pago. Puedes intentarlo cuando quieras.</p>}
      <div className="grid items-start gap-12 md:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold text-brand-900">Un plan. Todo el ranking.</h1>
          <p className="mt-4 text-lg text-muted">
            Sin niveles ni letras chiquitas: acceso completo a la tabla diaria, alertas, historial y tracker.
            Prueba 7 días y decide con datos.
          </p>
          <ul className="mt-8 space-y-3 text-sm">
            <li>✅ Cancelas en un clic desde tu cuenta</li>
            <li>✅ Si cancelas durante la prueba, no se te cobra</li>
            <li>✅ Historial público: puedes revisarlo antes de pagar</li>
          </ul>
        </div>
        <PriceCard promo={promo} />
      </div>
      <h2 className="mt-20 text-2xl font-extrabold text-brand-900">Preguntas frecuentes</h2>
      <FaqList items={FAQ} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }} />
    </div>
  );
}
