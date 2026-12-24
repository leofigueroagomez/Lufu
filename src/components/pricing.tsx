const price = Number(process.env.NEXT_PUBLIC_PRICE_MXN ?? 249);

export function PriceCard({ promo }: { promo?: string }) {
  return (
    <div className="card border-2 border-brand-600 p-8 shadow-xl">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-700">Plan mensual</p>
      <p className="mt-3 flex items-end gap-2">
        <span className="text-5xl font-extrabold text-brand-900">${price}</span>
        <span className="pb-2 text-muted">MXN / mes</span>
      </p>
      <p className="mt-1 text-sm font-semibold text-brand-700">7 días gratis · cancela cuando quieras</p>
      <ul className="mt-6 space-y-2 text-sm">
        {[
          "Ranking diario por edge: ML, Over 2.5 y BTTS",
          "Liga MX: ML, Over 2.5 y BTTS",
          "Historial con resultados y CLV",
          "Alertas por Telegram: señal máxima y línea a favor",
          "Tracker personal con ROI",
          "Análisis diario de los picks destacados",
        ].map((f) => (
          <li key={f} className="flex gap-2"><span className="text-brand-600">✓</span>{f}</li>
        ))}
      </ul>
      <form action={`/api/checkout${promo ? `?promo=${encodeURIComponent(promo)}` : ""}`} method="post" className="mt-8">
        <button className="btn-primary w-full text-base">Empezar prueba gratis</button>
      </form>
      <p className="mt-3 text-center text-xs text-muted">Pago seguro con Stripe. Al terminar la prueba se cobra ${price} MXN al mes. +18.</p>
    </div>
  );
}
