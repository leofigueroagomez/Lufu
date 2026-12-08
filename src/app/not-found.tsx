import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-lf grid min-h-[50vh] place-items-center py-16 text-center">
      <div>
        <p className="text-6xl font-extrabold text-brand-600">404</p>
        <h1 className="mt-2 text-2xl font-extrabold">Esta página no tiene edge</h1>
        <Link href="/hoy" className="btn-primary mt-6">Ver el ranking de hoy</Link>
      </div>
    </div>
  );
}
