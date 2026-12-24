# Arquitectura

```
The Odds API ──► ingest ──► odds_snapshots ─┐
football-data (varonil) ─► backfill ──► matches (histórico)
                                            ▼
                     model (Dixon-Coles por liga, 1 vez al día)
                                            ▼
                     ranking (mejor momio, consenso sin vig, blend, anomalías)
                                            ▼
            picks: candidate ──lock 10:00 CDMX──► shadow | published ──► closing/CLV ──► settle
                                            ▼
           content (Claude, con aprobación) · alerts (Telegram/WhatsApp) · /hoy · /historial
                                            ▼
                         Stripe (checkout + portal + webhooks) ──► subscriptions ──► RLS
```

## Pipeline (`src/lib/pipeline`)

Un solo endpoint, `GET /api/cron/tick` (Bearer `CRON_SECRET`), corre cada 15 min. Cada paso es **idempotente** y decide por sí mismo si le toca trabajar, así que correrlo de más no duplica nada; cada ejecución queda en `pipeline_runs` y cualquier error llega a tu Telegram.

| Paso | Qué hace | Cuándo trabaja |
|---|---|---|
| `ingest` | Momios ML y totales (The Odds API), BTTS por evento; crea/reconcilia partidos | cada 3 h; cada 25 min si hay partido en < 90 min |
| `model` | Ajusta el modelo (1 vez al día) y recalcula candidatos de las próximas 30 h | cada tick |
| `lock` | Congela picks: **sombra** o **publicado** según `publish_mode`, guarda `taken_price` | 10:00 CDMX y < 2 h antes del partido |
| `closing` | Momio de cierre (mejor precio antes del inicio) y CLV = tomado/cierre − 1 | al iniciar cada partido |
| `settle` | Marcadores (Odds API; respaldo CSV) → ganado/perdido/push y unidades; liquida apuestas del tracker ligadas | cada tick |
| `content` | Claude redacta análisis, resumen y posts; filtro de frases prohibidas; queda *pendiente* o auto-aprobado | 1 vez al día ≥ 10:00 |
| `alerts` | Señal máxima nueva y movimientos de línea a favor ≥ 5 %, solo a suscriptores; resumen en canal público | cada tick, con dedupe |
| `health` | Resumen de salud a tu Telegram | 8:00 CDMX |

## Modelo (`src/lib/model`)

- **Liga MX**: Dixon-Coles (Poisson bivariado con corrección de marcadores bajos), decaimiento temporal (vida media ≈ 1 año), prior hacia el promedio para equipos con pocos datos. Da 1X2, Over 2.5 y BTTS de la misma matriz de marcadores.
- **Liga MX Femenil**: mismo modelo, ajustado aparte con su propio histórico. Ligas activas y su llave de momios en `src/lib/catalog.ts` (`LEAGUES`, `ODDS_SPORT_KEY`). Una liga sin llave de momios, o con menos de 120 partidos terminados, no genera picks. Sus partidos llevan el prefijo `femenil-` en la URL.
- **Blend con mercado** (`market_blend`, 0.5 por defecto): probabilidad final = mezcla entre el modelo y el consenso sin vig. Reduce edges falsos mientras el modelo no demuestre que le gana al cierre (ver DECISIONS.md).
- **Overrides**: si tienes un modelo propio validado (p. ej. BTTS), sube un CSV en `/admin` y esas probabilidades tienen prioridad.
- **Anomalías**: edge > 15 %, momio fuera de 1.20–8.00, precio atípico vs consenso o momio viejo (> 8 h) → no entra a destacados y aparece en `/admin` para revisión.
- **Niveles**: Máxima ≥ 7 %, Alta ≥ 5 %, Media ≥ 3 %, Baja > 0. Destacados = top 8 con edge ≥ 3 %, máx. 2 por partido; nunca se rellena con picks malos.

## Datos y seguridad

- Esquema completo en `supabase/migrations/20261208000001_init.sql`. RLS en todas las tablas: el público ve picks solo cuando el partido ya empezó; los suscriptores ven los vivos; el usuario solo puede editar campos inofensivos de su perfil (no `is_admin`).
- `track_record` es una vista con `security_invoker`, así respeta RLS.
- El servidor usa `SUPABASE_SECRET_KEY` solo en rutas de servidor/cron; nunca llega al navegador.
- Webhooks: Stripe con firma, Telegram con `secret_token`, cron con Bearer.

## Cobro (`src/lib/billing`, `src/app/api`)

Checkout de Stripe (suscripción MXN, 7 días de prueba **con tarjeta**, se cancela sola si no hay método de pago, un trial por usuario, códigos promocionales de influencers vía `?promo=` o cookie). Portal del cliente para cancelar/cambiar tarjeta. Webhooks sincronizan `subscriptions`; `has_active_subscription()` controla el acceso. Correos de bienvenida, fin de prueba y pago fallido por Resend. Conversión enviada a Meta CAPI (deduplicada con el pixel).

## Adquisición

UTM/fbclid/ttclid/gclid/promo se guardan en cookie de primer toque (`proxy.ts`) y se copian al perfil al registrarse → puedes atribuir cada suscriptor a su campaña o influencer. Pixels de Meta/TikTok/GA4 solo cargan con consentimiento. Páginas públicas por partido (`/pronosticos/[slug]`) con JSON-LD para SEO, sitemap dinámico, OG image.
