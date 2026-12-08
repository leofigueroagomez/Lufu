import Link from "next/link";
import { connection } from "next/server";
import { getSession } from "@/lib/auth";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`flex items-center gap-2 font-extrabold tracking-tight ${light ? "text-white" : "text-brand-900"}`}>
      <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm text-white">LF</span>
      <span>Ludópatas Funcionales<sup className="text-[10px] font-semibold">®</sup></span>
    </Link>
  );
}

export async function Header() {
  // Todo el sitio se renderiza por solicitud: el contenido depende de la sesión y de datos vivos.
  await connection();
  let signedIn = false, subscriber = false, admin = false;
  try {
    const s = await getSession();
    signedIn = Boolean(s.user); subscriber = s.isSubscriber; admin = s.isAdmin;
  } catch {
    // Sin Supabase configurado (p. ej. build local): se muestra el header público
  }
  return (
    <header className="sticky top-0 z-40 border-b border-brand-100 bg-white/90 backdrop-blur">
      <div className="container-lf flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="flex items-center gap-1 text-sm font-semibold sm:gap-4">
          <Link href="/hoy" className="rounded-lg px-2 py-1 hover:bg-brand-50">Hoy</Link>
          <Link href="/historial" className="hidden rounded-lg px-2 py-1 hover:bg-brand-50 sm:block">Historial</Link>
          <Link href="/pronosticos" className="hidden rounded-lg px-2 py-1 hover:bg-brand-50 md:block">Pronósticos</Link>
          {signedIn && <Link href="/tracker" className="hidden rounded-lg px-2 py-1 hover:bg-brand-50 sm:block">Tracker</Link>}
          {admin && <Link href="/admin" className="rounded-lg px-2 py-1 text-amber-700 hover:bg-amber-50">Admin</Link>}
          {signedIn ? (
            <Link href="/cuenta" className="btn-ghost !py-1.5 text-sm">Cuenta</Link>
          ) : (
            <Link href="/entrar" className="rounded-lg px-2 py-1 hover:bg-brand-50">Entrar</Link>
          )}
          {!subscriber && <Link href="/precios" className="btn-primary !py-1.5 text-sm">Prueba 7 días</Link>}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 bg-brand-900 text-brand-100">
      <div className="container-lf grid gap-8 py-12 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Logo light />
          <p className="mt-3 max-w-sm text-sm text-brand-100/80">
            Picks de Liga MX y NFL ordenados por edge, no por corazonada. Marca registrada.
          </p>
        </div>
        <div className="text-sm">
          <p className="mb-2 font-bold text-white">Producto</p>
          <ul className="space-y-1">
            <li><Link href="/hoy">Ranking de hoy</Link></li>
            <li><Link href="/historial">Historial y CLV</Link></li>
            <li><Link href="/metodologia">Metodología</Link></li>
            <li><Link href="/precios">Precio</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-2 font-bold text-white">Legal</p>
          <ul className="space-y-1">
            <li><Link href="/juego-responsable">Juego responsable</Link></li>
            <li><Link href="/legal/terminos">Términos</Link></li>
            <li><Link href="/legal/privacidad">Aviso de privacidad</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="container-lf py-5 text-xs text-brand-100/70">
          +18. Contenido informativo y de entretenimiento para mayores de edad. Las apuestas implican riesgo de pérdida;
          un edge positivo es una ventaja estadística, no una garantía. No aceptamos apuestas ni somos casa de apuestas.
          Si el juego deja de ser diversión, visita <Link href="/juego-responsable" className="underline">juego responsable</Link>.
          © {new Date().getFullYear()} Ludópatas Funcionales®.
        </p>
      </div>
    </footer>
  );
}

export function ResponsibleBar() {
  return (
    <div className="bg-brand-950 py-1.5 text-center text-[11px] font-medium text-brand-100">
      +18 · Probabilidad, no certeza · Juega solo lo que puedas perder ·{" "}
      <Link href="/juego-responsable" className="underline">Juego responsable</Link>
    </div>
  );
}
