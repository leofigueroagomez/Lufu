# Checklist de lanzamiento — viernes 8 de enero de 2027 (Clausura J1)

## Semana 1 · 14–20 dic — Infraestructura y decisiones
- [ ] Confirmar las 4 decisiones (DECISIONS.md)
- [ ] Dominio comprado y conectado a Vercel (Pro)
- [ ] Supabase: migración, Auth (Site URL, Redirect URLs, SMTP con Resend), `npm run db:seed-teams`, `npm run backfill`
- [ ] Stripe México verificado; `npm run setup:stripe`; probar checkout con tarjeta de prueba `4242…` de punta a punta (prueba → cobro → portal → cancelación)
- [ ] The Odds API: key, primer `ingest --force`, confirmar si llega BTTS de Liga MX
- [ ] Telegram: bot, canal público, `npm run setup:telegram`, `TELEGRAM_ADMIN_CHAT_ID`
- [ ] `npm run make-admin -- tu@correo`
- [ ] **Modo sombra encendido** (por defecto) → a partir de aquí cada día suma historial

## Semana 2 · 21–27 dic — Operación en sombra
- [ ] Pipeline 7 días sin intervención (criterio de éxito): revisar mensajes de salud
- [ ] Ajustar alias de equipos que salgan en el log
- [ ] Revisar contenido IA diario; ajustar tono; decidir si auto-aprobar
- [ ] Legal: completar razón social, domicilio y correo en `/legal/privacidad` (marcados “por completar”) y revisar ambos textos legales — idealmente revisado por abogado
- [ ] WhatsApp (opcional): verificación de negocio y plantilla enviada a aprobación

## Semana 3 · 28 dic – 3 ene — Pre-lanzamiento
- [ ] Beta privada: 20–30 personas con código promocional (cupón 100 % 1 mes en Stripe)
- [ ] Pixels Meta/TikTok/GA4 + Meta CAPI (`META_CAPI_TOKEN`), verificar eventos en Events Manager
- [ ] Creativos y cuentas de anuncios aprobadas (ver MARKETING.md) — **1–7 ene ads**
- [ ] Revisar CLV en sombra por mercado; apagar o subir blend en los que vayan negativos
- [ ] Prueba de carga ligera: `/hoy`, `/precios`, checkout desde móvil

## Semana 4 · 4–8 ene — Lanzamiento
- [ ] Jueves 7: `/admin → En vivo`; *Publicar historial en sombra* si el CLV lo respalda
- [ ] Viernes 8: anuncio en canal + influencers; monitorear webhooks de Stripe y `pipeline_runs`
- [ ] Revisión a las 72 h: conversión registro→prueba→pago por fuente (UTM)

## Criterios de éxito fase 1
- Pago de punta a punta sin intervención humana
- 20–30 suscriptores de pago en la beta
- 7 días seguidos de pipeline sin intervención
- Historial y CLV visibles desde el día 1 (sombra promovida + backtest opcional etiquetado)
