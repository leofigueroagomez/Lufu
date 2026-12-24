import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Términos y condiciones", alternates: { canonical: "/legal/terminos" } };

export default function Terminos() {
  return (
    <article className="container-lf prose-lf max-w-3xl py-12">
      <h1 className="text-3xl font-extrabold text-brand-900">Términos y condiciones</h1>
      <p><i>Versión del 8 de diciembre de 2026. Plantilla operativa: debe revisarla un abogado antes del lanzamiento público.</i></p>
      <h2>1. El servicio</h2>
      <p>{SITE.name}® ofrece, mediante suscripción, información estadística y análisis sobre eventos deportivos (el “Servicio”). No somos casa de apuestas, no recibimos apuestas ni administramos fondos de los usuarios.</p>
      <h2>2. Requisitos</h2>
      <p>Debes ser mayor de 18 años y tener capacidad legal para contratar. Eres responsable de cumplir la legislación aplicable sobre apuestas en tu lugar de residencia.</p>
      <h2>3. Sin garantía de resultados</h2>
      <p>Las probabilidades, el edge y cualquier análisis son estimaciones. Los resultados pasados no garantizan resultados futuros. Toda decisión de apostar es exclusivamente tuya y bajo tu riesgo. {SITE.name} no se hace responsable por pérdidas derivadas del uso de la información.</p>
      <h2>4. Suscripción, prueba y pagos</h2>
      <ul>
        <li>El plan es mensual y se renueva automáticamente hasta que lo canceles.</li>
        <li>La prueba gratuita dura 7 días y aplica una vez por persona. Si no cancelas antes de que termine, se cobra el primer mes.</li>
        <li>Los pagos se procesan con Stripe. No almacenamos datos de tarjeta.</li>
        <li>Puedes cancelar en cualquier momento desde tu cuenta; conservarás el acceso hasta el fin del periodo pagado. No hay reembolsos proporcionales salvo lo que exija la ley.</li>
        <li>Podemos cambiar el precio con aviso previo de al menos 30 días por correo.</li>
      </ul>
      <h2>5. Uso permitido</h2>
      <p>La suscripción es personal. Queda prohibido revender, redistribuir o publicar el contenido de pago (tabla, alertas, análisis) sin autorización escrita. Podemos suspender cuentas que incumplan.</p>
      <h2>6. Propiedad intelectual</h2>
      <p>{SITE.name}® es marca registrada. El software, modelos, textos y diseño son propiedad de sus titulares.</p>
      <h2>7. Disponibilidad</h2>
      <p>Hacemos lo razonable para publicar el ranking diario, pero puede haber interrupciones por fallas de proveedores de datos. En ese caso no se generan obligaciones de compensación más allá de lo que exija la ley.</p>
      <h2>8. Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Para cualquier controversia, las partes se someten a los tribunales competentes de la Ciudad de México, sin perjuicio de los derechos que te otorga la Ley Federal de Protección al Consumidor.</p>
    </article>
  );
}
