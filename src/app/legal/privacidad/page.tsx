import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Aviso de privacidad", alternates: { canonical: "/legal/privacidad" } };

export default function Privacidad() {
  return (
    <article className="container-lf prose-lf max-w-3xl py-12">
      <h1 className="text-3xl font-extrabold text-brand-900">Aviso de privacidad integral</h1>
      <p><i>Versión del 8 de diciembre de 2026, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares. Plantilla operativa: completar razón social y domicilio y revisar con un abogado.</i></p>
      <h2>Responsable</h2>
      <p>{SITE.name}® (razón social y domicilio: por completar), responsable del tratamiento de tus datos personales.</p>
      <h2>Datos que tratamos</h2>
      <ul>
        <li>Identificación y contacto: correo electrónico, nombre opcional, número de WhatsApp y usuario de Telegram si decides ligarlos.</li>
        <li>Uso del servicio: apuestas que registras en tu tracker, preferencias de alertas.</li>
        <li>Facturación: estado de suscripción. Los datos de tarjeta los trata directamente Stripe.</li>
        <li>Medición: origen de tu visita (parámetros UTM) y, solo con tu consentimiento, cookies de medición de Meta, TikTok y Google.</li>
      </ul>
      <p>No tratamos datos personales sensibles.</p>
      <h2>Finalidades</h2>
      <p><b>Primarias:</b> crear y administrar tu cuenta, cobrar la suscripción, darte acceso al contenido, enviarte alertas que solicites y correos operativos. <b>Secundarias</b> (puedes negarte): enviarte promociones y medir la efectividad de nuestra publicidad.</p>
      <h2>Transferencias y encargados</h2>
      <p>Usamos proveedores que tratan datos por nuestra cuenta: Supabase (base de datos), Vercel (hospedaje), Stripe (pagos), Resend (correo), Telegram y Meta/WhatsApp (mensajería), Anthropic (redacción automatizada de análisis, sin datos personales de usuarios). No vendemos tus datos.</p>
      <h2>Derechos ARCO y revocación</h2>
      <p>Puedes acceder, rectificar, cancelar u oponerte al tratamiento de tus datos, o revocar tu consentimiento, escribiendo desde tu correo registrado a la dirección de contacto (por completar). Respondemos en un máximo de 20 días hábiles.</p>
      <h2>Cookies</h2>
      <p>Usamos cookies necesarias para la sesión y la atribución de origen. Las cookies de medición publicitaria solo se activan si las aceptas en el aviso de cookies.</p>
      <h2>Cambios</h2>
      <p>Publicaremos cualquier cambio en esta página e indicaremos la fecha de actualización.</p>
    </article>
  );
}
