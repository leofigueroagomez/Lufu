import type { Metadata } from "next";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/hoy";
  const plan = sp.plan === "1";
  return (
    <div className="container-lf grid min-h-[60vh] place-items-center py-16">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-2xl font-extrabold text-brand-900">{plan ? "Crea tu cuenta para empezar la prueba" : "Entra a tu cuenta"}</h1>
        <p className="mt-2 text-sm text-muted">{plan ? "Un paso: confirma tu correo y te llevamos directo al pago seguro (7 días gratis)." : "Si no tienes cuenta, se crea automáticamente."}</p>
        {sp.error && <p className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">El enlace expiró o ya se usó. Pide uno nuevo.</p>}
        <div className="mt-6"><LoginForm next={next} /></div>
      </div>
    </div>
  );
}
