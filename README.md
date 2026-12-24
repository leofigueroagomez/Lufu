# Ludópatas Funcionales — Fase 1

Tabla en vivo de picks (ML, Over 2.5, Ambos Anotan) para **Liga MX de primera división** (varonil; femenil en cuanto haya fuente de momios, ver [DECISIONS](docs/DECISIONS.md)), ordenados por *edge* (probabilidad del modelo − probabilidad implícita del mejor momio), con CLV, historial público, tracker personal, suscripción mensual con 7 días de prueba y alertas por Telegram/WhatsApp. Todo el pipeline corre solo; la supervisión diaria es de ~30 min (ver [docs/RUNBOOK.md](docs/RUNBOOK.md)).

| Documento | Para qué |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Cómo funciona: datos → modelo → ranking → publicación → cierre/CLV → cobro |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | Rutina diaria de 30 min y qué hacer si algo falla |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Las 4 decisiones de la semana 1 y la validación honesta del modelo |
| [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md) | Del 14 dic al lanzamiento del 8 ene 2027 |
| [docs/MARKETING.md](docs/MARKETING.md) | Ads (políticas Meta/TikTok), influencers con códigos, embudo y medición |

## Stack

Next.js 16 (App Router) en Vercel · Supabase (Postgres + Auth + RLS) · Stripe Billing (MXN) · The Odds API · Claude API (contenido) · Telegram Bot API / WhatsApp Cloud API · Resend.

## Puesta en marcha (una sola vez, ~1 hora)

1. **Supabase**: crea un proyecto (región `us-east-1`, junto a Vercel `iad1`). En *SQL Editor* ejecuta `supabase/migrations/20261208000001_init.sql` (o `supabase db push`). En *Authentication → URL Configuration* pon `Site URL = https://tu-dominio` y agrega `https://tu-dominio/auth/callback` a *Redirect URLs*. Configura SMTP propio (Resend) para que el enlace mágico no caiga en spam.
2. **Variables**: `cp .env.example .env.local` y llena al menos las marcadas `[REQ]`.
3. **Datos base**:
   ```bash
   npm install
   npm run db:seed-teams
   npm run backfill        # ~1 min: carga Liga MX desde 2023 + backtest ML (oculto al público)
   ```
4. **Stripe**: `npm run setup:stripe` crea producto, precio mensual MXN, portal del cliente y webhook. Copia `STRIPE_PRICE_ID` y `STRIPE_WEBHOOK_SECRET` que imprime. En el dashboard activa *Smart Retries* y los correos de pago fallido.
5. **Vercel**: importa el repo, pega las variables (Production), conecta el dominio y despliega. Requiere plan **Pro** (uso comercial y cron cada 15 min). Si usas Hobby, el cron de GitHub Actions (`.github/workflows/pipeline.yml`, secrets `SITE_URL` y `CRON_SECRET`) hace el trabajo.
6. **Telegram**: crea el bot con @BotFather, llena `TELEGRAM_*` y corre `npm run setup:telegram`. Crea el canal público y agrega al bot como admin.
7. **Admin**: entra al sitio con tu correo y corre `npm run make-admin -- tu@correo.com`. Ya ves `/admin`.

El sitio arranca en **modo sombra** (`publish_mode = shadow`): genera y bloquea picks todos los días sin publicarlos, para llegar al lanzamiento con historial y CLV reales. El día del lanzamiento cambias a *publicar* en `/admin`.

## Comandos

```bash
npm run dev               # desarrollo local
npm run lint && npm run typecheck && npm test && npm run build   # lo mismo que corre CI
npm run pipeline:tick     # corre el ciclo completo una vez (idempotente)
npm run pipeline:job -- ingest --force   # un paso suelto: ingest|model|lock|closing|settle|content|alerts|health
npm run backfill -- --since 2023-07-01 --backtest-from 2026-07-01
```

## Juego responsable

Barra +18 en todo el sitio, confirmación de edad al registrarse, sin lenguaje de "apuesta segura" (filtro automático en el contenido IA), página `/juego-responsable` con Línea de la Vida (800 911 2000) y sin afiliados ni ads de casas de apuesta.
