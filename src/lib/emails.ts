// Plantillas de correo transaccional (HTML simple, compatible con clientes de correo).
import { env } from "@/lib/env";

const wrap = (title: string, body: string, cta?: { label: string; url: string }) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#0f2a1d">
  <div style="background:#0d2b1e;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
    <strong style="font-size:18px">Ludópatas Funcionales</strong>
  </div>
  <div style="border:1px solid #e2e8e4;border-top:0;padding:24px;border-radius:0 0 12px 12px">
    <h1 style="font-size:20px;margin:0 0 12px">${title}</h1>
    ${body}
    ${cta ? `<p style="margin:24px 0"><a href="${cta.url}" style="background:#16a34a;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">${cta.label}</a></p>` : ""}
    <p style="color:#6b7c72;font-size:12px;margin-top:24px">+18 · Las apuestas implican riesgo. Nuestros picks son probabilidades, no certezas. Juega solo lo que puedas perder.
    <a href="${env.siteUrl()}/juego-responsable" style="color:#6b7c72">Juego responsable</a></p>
  </div>
</div>`;

export const welcomeEmail = (trial: boolean) =>
  wrap(
    trial ? "Tu prueba de 7 días ya empezó" : "Tu suscripción está activa",
    `<p>Ya tienes acceso al ranking diario por edge: todos los picks de ML, Over 2.5 y BTTS ordenados de mayor a menor valor.</p>
     <p><b>3 cosas para empezar:</b></p>
     <ol><li>Revisa la tabla de hoy: lo de arriba es lo de más valor.</li>
     <li>Liga Telegram en tu cuenta para recibir las señales máximas y los movimientos de línea a favor.</li>
     <li>Registra tus apuestas en el tracker y compara tu momio contra el cierre.</li></ol>`,
    { label: "Ver la tabla de hoy", url: `${env.siteUrl()}/hoy` },
  );

export const trialEndingEmail = () =>
  wrap(
    "Tu prueba termina en 3 días",
    `<p>Si quieres seguir con el ranking diario, no tienes que hacer nada: se cobrará tu plan mensual automáticamente.</p>
     <p>Si prefieres cancelar, hazlo en un clic desde tu cuenta antes de que termine la prueba. Sin llamadas ni letras chiquitas.</p>`,
    { label: "Administrar mi suscripción", url: `${env.siteUrl()}/cuenta` },
  );

export const paymentFailedEmail = (url: string) =>
  wrap(
    "No pudimos procesar tu pago",
    `<p>Tu banco rechazó el último cobro. Actualiza tu método de pago para no perder acceso al ranking. Stripe reintentará el cobro automáticamente.</p>`,
    { label: "Actualizar pago", url },
  );
